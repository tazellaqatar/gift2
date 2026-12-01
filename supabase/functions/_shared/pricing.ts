// supabase/functions/_shared/pricing.ts
// Order-line pricing shared by every MyFatoorah payment entry point.
//
// Every platform fee is calculated on the BASE item amount (the gift card's
// face value), never on the fee-inclusive checkout total:
//
//   Standard order: customer 3.6% + vendor commission 5.0% of base
//   Bulk order:     customer 2.6% + vendor commission 3.0% of base
//
// The customer pays base + customer fee. MyFatoorah is told to deposit
// base - vendor commission to the seller (ProposedDepositShare), so the
// platform keeps the customer fee plus the vendor commission.
//
//   vendor_share_minor + commission_minor = base (face value)
//   vendor_share_minor + commission_minor + service_fee_minor = total
//
// Keep the percentages in step with web/lib/pricing.ts and with
// bulk_checkout_create in supabase/migrations.

export type OrderTier = 'standard' | 'bulk';

/** Standard (single gift-card / basket) checkout rates, percentage of base. */
export const SERVICE_FEE_PERCENT = 3.6;
export const VENDOR_COMMISSION_PERCENT = 5;

/** Bulk-order rates (business/enterprise portal), percentage of base. */
export const BULK_SERVICE_FEE_PERCENT = 2.6;
export const BULK_VENDOR_COMMISSION_PERCENT = 3;

export interface PricingRates {
  /** Which fee schedule the order was charged under. */
  tier: OrderTier;
  /** Customer service fee, percentage of the base amount. */
  customerFeeRate: number;
  /** Vendor commission retained by the platform, percentage of base. */
  vendorFeeRate: number;
}

export const STANDARD_PRICING: PricingRates = {
  tier: 'standard',
  customerFeeRate: SERVICE_FEE_PERCENT,
  vendorFeeRate: VENDOR_COMMISSION_PERCENT,
};

export const BULK_PRICING: PricingRates = {
  tier: 'bulk',
  customerFeeRate: BULK_SERVICE_FEE_PERCENT,
  vendorFeeRate: BULK_VENDOR_COMMISSION_PERCENT,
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

/**
 * Price one order line from its base (face) value and the tier rates.
 * Commission and seller share are both derived from the base amount, so a
 * 100.00 standard line pays the seller 95.00 and keeps 8.60 in total (5.00
 * vendor commission + 3.60 customer fee).
 */
export function priceOrderItem(
  unitPriceMinor: number,
  rates: PricingRates = STANDARD_PRICING,
): OrderItemPrice {
  const fee = serviceFeeMinor(unitPriceMinor, rates.customerFeeRate);
  const totalMinor = unitPriceMinor + fee;
  const commissionMinor = Math.round((unitPriceMinor * rates.vendorFeeRate) / 100);
  return {
    unitPriceMinor,
    serviceFeeMinor: fee,
    totalMinor,
    commissionMinor,
    // Subtract rather than round independently so share + commission = base
    // exactly, and the seller's deposit can never exceed what was charged.
    vendorShareMinor: unitPriceMinor - commissionMinor,
  };
}

/** The seller's net share of a base amount: base * (1 - vendor_fee_rate). */
export function proposedDepositMinor(
  baseMinor: number,
  rates: PricingRates = STANDARD_PRICING,
): number {
  if (!Number.isFinite(baseMinor) || baseMinor <= 0) return 0;
  return baseMinor - Math.round((baseMinor * rates.vendorFeeRate) / 100);
}

/**
 * Read the admin-tunable standard rates. Bulk orders keep their fixed 2.6% /
 * 3% (bulk_checkout_create snapshots them on the order). The legacy
 * `pricing.platform_commission_percent` is deliberately not read: it was a
 * percentage of the fee-inclusive total, which is a different number.
 */
export async function getPlatformPricingRates(admin: any): Promise<PricingRates> {
  const keys = ['pricing.service_fee_percent', 'pricing.vendor_commission_percent'];
  const { data } = await admin.from('system_settings').select('key, value').in('key', keys);
  const map = new Map<string, unknown>((data ?? []).map((r: any) => [r.key, r.value]));
  const read = (key: string, fallback: number) => {
    const parsed = Number(map.get(key));
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 ? parsed : fallback;
  };
  return {
    tier: 'standard',
    customerFeeRate: read(keys[0], STANDARD_PRICING.customerFeeRate),
    vendorFeeRate: read(keys[1], STANDARD_PRICING.vendorFeeRate),
  };
}
