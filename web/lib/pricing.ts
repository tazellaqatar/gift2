// web/lib/pricing.ts
// Customer-facing bulk pricing plus the refund split helper.
// The bulk_checkout_create RPC applies the same numbers server-side, so this
// display is never the authority for what the provider charges. Keep the
// percentages in step with the RPC and with
// supabase/functions/_shared/pricing.ts.

/** Service fee added on top of a bulk order's card value, as a percentage. */
export const BULK_SERVICE_FEE_PERCENT = 2.6;

/** Service fee in fils for one bulk line, rounded to the nearest fil. */
export function bulkServiceFeeMinor(amountMinor: number): number {
  return Math.round((amountMinor * BULK_SERVICE_FEE_PERCENT) / 100);
}

/** What the bulk buyer pays for one line: card value plus the service fee. */
export function bulkTotalWithServiceFeeMinor(amountMinor: number): number {
  return amountMinor + bulkServiceFeeMinor(amountMinor);
}

export interface SupplierRefundParts {
  /** What is deducted from the seller's own balance. */
  supplierDeductedMinor: number;
  /** What the platform returns from its fee retention. */
  vendorDeductMinor: number;
}

/**
 * Split one supplier's slice of a refund into the seller deduction and the
 * platform's contribution. The seller keeps the same net-to-invoice ratio they
 * were credited with, mirroring myfatoorah_payment_refunded in
 * supabase/migrations, so a full refund reverses the sale exactly.
 *
 * The two parts always add up to the refunded slice, which is what the
 * customer receives.
 */
export function supplierRefundParts(input: {
  refundMinor: number;
  invoiceShareMinor: number;
  netShareMinor: number;
}): SupplierRefundParts {
  const refund = Math.max(0, Math.round(Number(input.refundMinor) || 0));
  // A payment recorded before the split existed has no net share to work from;
  // deduct the whole gross refund from the seller, as it always used to.
  if (!(input.invoiceShareMinor > 0) || !(input.netShareMinor > 0)) {
    return { supplierDeductedMinor: refund, vendorDeductMinor: 0 };
  }
  const supplierDeductedMinor = Math.min(
    Math.round(input.netShareMinor),
    Math.round((refund * input.netShareMinor) / input.invoiceShareMinor),
  );
  return { supplierDeductedMinor, vendorDeductMinor: refund - supplierDeductedMinor };
}
