// supabase/functions/_shared/pricing.ts
// Order-line pricing shared by every MyFatoorah payment entry point.
//
// The customer pays a service fee on top of the gift-card amount. The fee is
// part of the order line's total, so it is part of the invoice total and of
// the supplier share the provider allocates: there is no separate line item for
// MyFatoorah to reconcile.
//
// MyFatoorah deducts the platform commission from that supplier share, so the
// commission recorded here is the percentage of the share, not of face value.
// Keep PLATFORM_COMMISSION_PERCENT in step with the commission configured on
// the account's suppliers.

export const SERVICE_FEE_PERCENT = 3.6;
export const PLATFORM_COMMISSION_PERCENT = 7;

/** Service fee in fils, rounded to the nearest fil. */
export function serviceFeeMinor(amountMinor: number): number {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) return 0;
  return Math.round((amountMinor * SERVICE_FEE_PERCENT) / 100);
}

export interface OrderItemPrice {
  unitPriceMinor: number;
  serviceFeeMinor: number;
  totalMinor: number;
  commissionMinor: number;
  vendorShareMinor: number;
}

/** Price one order line from its face value. */
export function priceOrderItem(unitPriceMinor: number): OrderItemPrice {
  const fee = serviceFeeMinor(unitPriceMinor);
  const totalMinor = unitPriceMinor + fee;
  const commissionMinor = Math.round((totalMinor * PLATFORM_COMMISSION_PERCENT) / 100);
  return {
    unitPriceMinor,
    serviceFeeMinor: fee,
    totalMinor,
    commissionMinor,
    vendorShareMinor: totalMinor - commissionMinor,
  };
}
