// web/lib/pricing.ts
// Customer-facing bulk pricing. The bulk_checkout_create RPC applies the same
// numbers server-side, so this display is never the authority for what the
// provider charges. Keep the percentage in step with the RPC and with
// supabase/functions/_shared/pricing.ts.

/** Service fee added on top of a bulk order's card value, as a percentage. */
export const BULK_SERVICE_FEE_PERCENT = 2.5;

/** Service fee in fils for one bulk line, rounded to the nearest fil. */
export function bulkServiceFeeMinor(amountMinor: number): number {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) return 0;
  return Math.round((amountMinor * BULK_SERVICE_FEE_PERCENT) / 100);
}

/** What the buyer pays for one bulk line: card value plus the service fee. */
export function bulkTotalWithServiceFeeMinor(amountMinor: number): number {
  return amountMinor + bulkServiceFeeMinor(amountMinor);
}
