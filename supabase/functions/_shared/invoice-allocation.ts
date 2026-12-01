// Pure helpers shared by every MyFatoorah payment entry point.
// No Deno globals and no network calls here, so the same code runs in Edge
// Functions and in unit tests.
//
// Each line carries two amounts, both in minor units:
//   amountMinor  - the fee-inclusive InvoiceShare (what the customer paid)
//   depositMinor - the seller's net ProposedDepositShare (base - commission)
//
// The invoice's Suppliers[] therefore tells MyFatoorah exactly how much to
// deposit with each seller instead of relying on a portal-wide commission.

export interface AllocationLine {
  supplierCode: string | number | null | undefined;
  /** Fee-inclusive share of the invoice, in minor units (InvoiceShare). */
  amountMinor: number;
  /** Seller net share of the invoice, in minor units (ProposedDepositShare). */
  depositMinor: number;
}

export interface AggregatedShare {
  supplierCode: string;
  amountMinor: number;
  depositMinor: number;
}

export interface InvoiceSupplier {
  SupplierCode: number;
  InvoiceShare: number;
  ProposedDepositShare: number;
}

/** 125000 fils -> 1250.00 QAR, rounded to provider precision. */
export function minorToMajor(minor: number): number {
  return Number((Number(minor) / 100).toFixed(2));
}

/** Collapse one line per order item into one share per supplier. */
export function aggregateSupplierShares(lines: AllocationLine[]): AggregatedShare[] {
  const totals = new Map<string, { amountMinor: number; depositMinor: number }>();
  for (const line of lines) {
    const code = String(line.supplierCode ?? '').trim();
    if (!code || !Number.isFinite(line.amountMinor) || line.amountMinor <= 0) continue;
    const deposit = Number.isFinite(line.depositMinor) ? line.depositMinor : 0;
    const current = totals.get(code) ?? { amountMinor: 0, depositMinor: 0 };
    totals.set(code, {
      amountMinor: current.amountMinor + line.amountMinor,
      depositMinor: current.depositMinor + deposit,
    });
  }
  return [...totals.entries()].map(([supplierCode, value]) => ({
    supplierCode,
    amountMinor: value.amountMinor,
    depositMinor: value.depositMinor,
  }));
}

/** v2 Suppliers[]: fee-inclusive InvoiceShare plus the exact seller deposit. */
export function buildInvoiceSuppliers(lines: AllocationLine[]): InvoiceSupplier[] {
  return aggregateSupplierShares(lines).map((share) => ({
    SupplierCode: Number(share.supplierCode),
    InvoiceShare: minorToMajor(share.amountMinor),
    ProposedDepositShare: minorToMajor(Math.min(share.depositMinor, share.amountMinor)),
  }));
}

/** The sum of all InvoiceShare values must equal the invoice total. */
export function supplierSharesMatchTotal(shares: Array<{ InvoiceShare: number }>, totalMinor: number): boolean {
  const sum = shares.reduce((total, share) => total + Math.round(Number(share.InvoiceShare || 0) * 100), 0);
  return sum === Math.round(Number(totalMinor) || 0);
}

/** True when every supplier's deposit is at or below its invoice share. */
export function depositsWithinInvoiceShares(
  shares: Array<{ InvoiceShare: number; ProposedDepositShare: number }>,
): boolean {
  return shares.every(
    (share) =>
      Number(share.ProposedDepositShare) >= 0 &&
      Number(share.ProposedDepositShare) <= Number(share.InvoiceShare),
  );
}

/** Returns a human-readable reason when a supplier cannot receive payments. */
export function supplierReadinessIssue(supplier: {
  status?: string | null;
  supplierCode?: string | number | null;
  supplierStatus?: string | null;
  paymentEligibility?: boolean | null;
  platformStatus?: string | null;
}): string | null {
  if (!supplier.supplierCode) return 'supplier_not_ready';
  if (supplier.platformStatus && !['approved', 'active'].includes(String(supplier.platformStatus))) {
    return 'supplier_not_ready';
  }
  if (String(supplier.supplierStatus ?? '').toLowerCase() !== 'active') return 'supplier_not_active';
  if (!supplier.paymentEligibility) return 'payments_not_enabled';
  return null;
}
