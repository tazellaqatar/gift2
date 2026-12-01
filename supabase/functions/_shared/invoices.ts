// Shared MyFatoorah invoice creation for every payment entry point:
// Expo checkout, bulk checkout and MCP payment links.
// All supplier resolution, validation, allocation and recording lives here.

import { sendPayment } from './myfatoorah.ts';
import { BULK_PRICING, STANDARD_PRICING, proposedDepositMinor, type PricingRates } from './pricing.ts';
import {
  buildInvoiceSuppliers,
  depositsWithinInvoiceShares,
  minorToMajor,
  supplierReadinessIssue,
  supplierSharesMatchTotal,
  type AllocationLine,
} from './invoice-allocation.ts';

export class InvoiceError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'InvoiceError';
  }
}

export interface CreateInvoiceInput {
  orderId: string;
  reference: string;
  customerName: string;
  customerEmail?: string | null;
  customerMobile?: string | null;
  language?: 'en' | 'ar';
  notificationOption?: 'LNK' | 'EML' | 'SMS' | 'ALL';
  callbackUrl: string;
  errorUrl: string;
  webhookUrl: string;
}

export interface CreatedInvoice {
  invoiceId: string;
  invoiceUrl: string;
  amountMinor: number;
  suppliers: Array<{ SupplierCode: number; InvoiceShare: number; ProposedDepositShare: number }>;
}

/**
 * The rates recorded on the order at checkout win, so an invoice is always
 * built (and later refunded) with the exact tier that was applied. Only an
 * order written before the tier was persisted falls back to the default tier.
 */
function orderRates(order: any): PricingRates {
  const defaults = order?.pricing_tier === 'bulk' ? BULK_PRICING : STANDARD_PRICING;
  const customer = Number(order?.customer_fee_rate);
  const vendor = Number(order?.vendor_fee_rate);
  return {
    tier: defaults.tier,
    customerFeeRate: Number.isFinite(customer) && customer >= 0 ? customer : defaults.customerFeeRate,
    vendorFeeRate: Number.isFinite(vendor) && vendor >= 0 ? vendor : defaults.vendorFeeRate,
  };
}

/** Resolve the supplier for each order line, validate readiness and allocate. */
export async function allocationForOrder(admin: any, orderId: string) {
  const [{ data: items, error: itemError }, { data: order }] = await Promise.all([
    admin
      .from('order_items')
      .select('id, product_id, total_minor, unit_price_minor, quantity, service_fee_minor, vendor_share_minor')
      .eq('order_id', orderId),
    admin
      .from('orders')
      .select('total_minor, pricing_tier, customer_fee_rate, vendor_fee_rate')
      .eq('id', orderId)
      .maybeSingle(),
  ]);
  if (itemError || !items?.length) {
    throw new InvoiceError('order_has_no_items', 'This order has no gift cards to pay for.');
  }

  const rates = orderRates(order);
  const productIds = [...new Set(items.map((item: any) => item.product_id))];
  const { data: products, error: productError } = await admin
    .from('products')
    .select(
      'id, vendors(id,status,myfatoorah_supplier_code,myfatoorah_supplier_status,payment_eligibility), enterprise_partners(id,status,myfatoorah_supplier_code,myfatoorah_supplier_status,payment_eligibility)',
    )
    .in('id', productIds);
  if (productError) {
    throw new InvoiceError('catalogue_unavailable', 'Could not verify the gift cards right now.');
  }

  const byId = new Map<string, any>(((products ?? []) as any[]).map((product) => [product.id, product]));
  const lines: AllocationLine[] = [];
  let amountMinor = 0;

  for (const item of items as any[]) {
    const product = byId.get(item.product_id);
    const vendor = Array.isArray(product?.vendors) ? product?.vendors[0] : product?.vendors;
    const partner = Array.isArray(product?.enterprise_partners)
      ? product?.enterprise_partners[0]
      : product?.enterprise_partners;
    const supplier = vendor ?? partner;
    const issue = supplierReadinessIssue({
      supplierCode: supplier?.myfatoorah_supplier_code,
      supplierStatus: supplier?.myfatoorah_supplier_status,
      paymentEligibility: supplier?.payment_eligibility,
      platformStatus: vendor ? vendor.status : partner?.status,
    });
    if (issue) throw new InvoiceError(issue, 'The business selling this gift card is not ready to accept payments.');

    const invoiceMinor = Number(item.total_minor ?? 0);
    if (!Number.isFinite(invoiceMinor) || invoiceMinor <= 0) {
      throw new InvoiceError('invalid_order_total', 'This order has no payable amount.');
    }

    // Fees are calculated on the base (face) value, which is the line total
    // without the customer service fee.
    const feeMinor = Number(item.service_fee_minor ?? 0);
    const baseMinor = feeMinor > 0
      ? invoiceMinor - feeMinor
      : Number(item.unit_price_minor ?? 0) * Number(item.quantity ?? 1);

    // Prefer the split recorded on the line at checkout; derive it from the
    // order's tier for lines written before the split existed.
    const storedDeposit = Number(item.vendor_share_minor ?? 0);
    const depositMinor = storedDeposit > 0
      ? Math.min(storedDeposit, invoiceMinor)
      : proposedDepositMinor(Math.max(baseMinor, 0), rates);

    lines.push({
      supplierCode: supplier.myfatoorah_supplier_code,
      amountMinor: invoiceMinor,
      depositMinor,
    });
    amountMinor += invoiceMinor;
  }

  const suppliers = buildInvoiceSuppliers(lines);
  if (
    !suppliers.length ||
    !supplierSharesMatchTotal(suppliers, amountMinor) ||
    !depositsWithinInvoiceShares(suppliers)
  ) {
    throw new InvoiceError('allocation_mismatch', 'The supplier allocation does not match the order total.');
  }

  // InvoiceValue is the sum of InvoiceShares above; the order must agree, or
  // the confirmation step (which compares the paid amount with our record)
  // would reject a legitimate payment.
  const orderTotal = Number(order?.total_minor ?? amountMinor);
  if (Number.isFinite(orderTotal) && orderTotal !== amountMinor) {
    throw new InvoiceError('allocation_mismatch', 'The order total does not match its payable lines.');
  }

  return { amountMinor, suppliers };
}

/** Creates and records one v2 invoice for an existing order. */
export async function createInvoiceForOrder(admin: any, input: CreateInvoiceInput): Promise<CreatedInvoice> {
  const { amountMinor, suppliers } = await allocationForOrder(admin, input.orderId);

  const payload: Record<string, unknown> = {
    CustomerName: input.customerName || 'Tazella customer',
    NotificationOption: input.notificationOption ?? 'LNK',
    // Strictly the sum of Suppliers[].InvoiceShare, never a separately rounded
    // total, so MyFatoorah's validation cannot reject the allocation.
    InvoiceValue: minorToMajor(amountMinor),
    DisplayCurrencyIso: 'QAR',
    CustomerReference: input.reference,
    UserDefinedField: input.orderId,
    CallBackUrl: input.callbackUrl,
    ErrorUrl: input.errorUrl,
    WebhookUrl: input.webhookUrl,
    Suppliers: suppliers,
  };
  if (input.customerEmail) payload.CustomerEmail = input.customerEmail;
  if (input.customerMobile) payload.CustomerMobile = input.customerMobile;
  if (input.language === 'ar') payload.Language = 'AR';

  const provider = await sendPayment(payload);
  const invoiceId = String(provider?.InvoiceId ?? '');
  const invoiceUrl = String(provider?.InvoiceURL ?? '');
  if (!invoiceId || !invoiceUrl) {
    throw new InvoiceError('payment_provider_error', 'The payment provider did not return a payment link.');
  }

  const { error } = await admin.rpc('myfatoorah_payment_recorded', {
    p_order_id: input.orderId,
    p_invoice_id: invoiceId,
    p_invoice_url: invoiceUrl,
    p_payment_url: invoiceUrl,
    p_supplier_code: String(suppliers[0].SupplierCode),
    p_provider_response: { suppliers },
  });
  if (error) {
    throw new InvoiceError('payment_record_failed', 'Could not record the payment safely.');
  }

  return { invoiceId, invoiceUrl, amountMinor, suppliers };
}
