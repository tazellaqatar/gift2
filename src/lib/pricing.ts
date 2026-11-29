// src/lib/pricing.ts
// Customer-facing pricing shown before payment. The server applies the same
// numbers when it creates the order, so the checkout display is never the
// authority for what MyFatoorah charges.
import { assertInteger } from './money';

/** Service fee charged on top of the gift-card amount, as a percentage. */
export const SERVICE_FEE_PERCENT = 3.6;

/** Service fee in fils for a gift-card amount, rounded to the nearest fil. */
export function serviceFeeMinor(amountMinor: number): number {
  assertInteger(amountMinor);
  if (amountMinor <= 0) return 0;
  return Math.round((amountMinor * SERVICE_FEE_PERCENT) / 100);
}

/** What the customer pays: gift-card amount plus the service fee. */
export function totalWithServiceFeeMinor(amountMinor: number): number {
  return amountMinor + serviceFeeMinor(amountMinor);
}
