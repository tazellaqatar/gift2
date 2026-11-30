// supabase/functions/_shared/pricing.ts
// Order-line pricing shared by every MyFatoorah payment entry point.
//
// The customer pays a service fee on top of the gift-card amount. The fee is
// part of the order line's total, so it is part of the invoice total and of
// the supplier share the provider allocates: there is no separate line item for
// MyFatoorah to reconcile.
//
// MyFatoorah deducts the platform commission from that supplier share
// (CommissionPercentage is a percentage of the supplier's InvoiceShare), so the
// commission recorded here is the percentage of the fee-inclusive share, not of
// face value. Keeping it on the share is also what makes the split reconcile:
// vendor_share_minor + commission_minor = the amount the customer paid.
// Keep the percentages in step with the commission configured on the account's
// suppliers.

/** Gift-card checkout rates (mobile app, single-card invoice). */
export const SERVICE_FEE_PERCENT = 3.6;
export const PLATFORM_COMMISSION_PERCENT = 8.6;

/** Bulk-order rates (business/enterprise portal). Lower fee, lower commission. */
export const BULK_SERVICE_FEE_PERCENT = 2.5;
export const BULK_PLATFORM_COMMISSION_PERCENT = 3;

export interface PricingRates {
  serviceFeePercent: number;
  commissionPercent: number;
}

export const GIFT_CARD_PRICING: PricingRates = {
  serviceFeePercent: SERVICE_FEE_PERCENT,
  commissionPercent: PLATFORM_COMMISSION_PERCENT,
};

export const BULK_PRICING: PricingRates = {
  serviceFeePercent: BULK_SERVICE_FEE_PERCENT,
  commissionPercent: BULK_PLATFORM_COMMISSION_PERCENT,
};

/** Service fee in fils, rounded to the nearest fil. */
export function serviceFeeMinor(
  amountMinor: number,
  percent: number = SERVICE_FEE_PERCENT,
): number {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) return 0;
  return Math.round((amountMinor * percent) / 100);
}

export interface OrderItemPrice {
  unitPriceMinor: number;
  serviceFeeMinor: number;
  totalMinor: number;
  commissionMinor: number;
  vendorShareMinor: number;
}

/** Price one order line from its face value and the rates for its checkout. */
export function priceOrderItem(
  unitPriceMinor: number,
  rates: PricingRates = GIFT_CARD_PRICING,
): OrderItemPrice {
  const fee = serviceFeeMinor(unitPriceMinor, rates.serviceFeePercent);
  const totalMinor = unitPriceMinor + fee;
  const commissionMinor = Math.round((totalMinor * rates.commissionPercent) / 100);
  return {
    unitPriceMinor,
    serviceFeeMinor: fee,
    totalMinor,
    commissionMinor,
    vendorShareMinor: totalMinor - commissionMinor,
  };
}

/** Read platform pricing rates from system_settings, falling back to defaults. */
export async function getPlatformPricingRates(admin: any): Promise<PricingRates> {
  const { data } = await admin
    .from('system_settings')
    .select('key, value')
    .in('key', ['pricing.platform_commission_percent', 'pricing.service_fee_percent']);
  const map = new Map((data ?? []).map((r: any) => [r.key, r.value]));
  const commission = Number(map.get('pricing.platform_commission_percent'));
  const fee = Number(map.get('pricing.service_fee_percent'));
  return {
    serviceFeePercent: Number.isFinite(fee) && fee >= 0 && fee <= 100 ? fee : SERVICE_FEE_PERCENT,
    commissionPercent:
      Number.isFinite(commission) && commission >= 0 && commission <= 100
        ? commission
        : PLATFORM_COMMISSION_PERCENT,
  };
}
