import { describe, expect, it } from 'vitest';
import {
  aggregateSupplierShares,
  buildInvoiceSuppliers,
  depositsWithinInvoiceShares,
  minorToMajor,
  supplierReadinessIssue,
  supplierSharesMatchTotal,
} from './invoice-allocation.ts';
import { BULK_PRICING, STANDARD_PRICING, priceOrderItem } from './pricing.ts';

describe('supplier allocation helpers', () => {
  it('groups multiple lines belonging to the same supplier', () => {
    const shares = aggregateSupplierShares([
      { supplierCode: '123', amountMinor: 4500, depositMinor: 4200 },
      { supplierCode: 123, amountMinor: 2500, depositMinor: 2350 },
      { supplierCode: '456', amountMinor: 3000, depositMinor: 2910 },
    ]);
    expect(shares).toEqual([
      { supplierCode: '123', amountMinor: 7000, depositMinor: 6550 },
      { supplierCode: '456', amountMinor: 3000, depositMinor: 2910 },
    ]);
  });

  it('builds v2 Suppliers[] with InvoiceShare and ProposedDepositShare', () => {
    const suppliers = buildInvoiceSuppliers([
      { supplierCode: '123', amountMinor: 7000, depositMinor: 6650 },
      { supplierCode: '456', amountMinor: 3000, depositMinor: 2910 },
    ]);
    expect(suppliers).toEqual([
      { SupplierCode: 123, InvoiceShare: 70, ProposedDepositShare: 66.5 },
      { SupplierCode: 456, InvoiceShare: 30, ProposedDepositShare: 29.1 },
    ]);
  });

  it('never proposes a deposit above the invoice share', () => {
    const suppliers = buildInvoiceSuppliers([
      { supplierCode: '123', amountMinor: 100, depositMinor: 500 },
    ]);
    expect(suppliers[0].ProposedDepositShare).toBe(1);
    expect(depositsWithinInvoiceShares(suppliers)).toBe(true);
  });

  it('reconciles shares with the invoice total', () => {
    const suppliers = buildInvoiceSuppliers([
      { supplierCode: '123', amountMinor: 12345, depositMinor: 11728 },
      { supplierCode: '456', amountMinor: 5555, depositMinor: 5277 },
    ]);
    expect(supplierSharesMatchTotal(suppliers, 17900)).toBe(true);
    expect(supplierSharesMatchTotal(suppliers, 17901)).toBe(false);
  });

  it('converts fils to major units', () => {
    expect(minorToMajor(125000)).toBe(1250);
    expect(minorToMajor(1)).toBe(0.01);
  });

  it('reports why a supplier is not eligible', () => {
    expect(supplierReadinessIssue({ supplierCode: '1', supplierStatus: 'active', paymentEligibility: true })).toBeNull();
    expect(supplierReadinessIssue({ supplierCode: null, supplierStatus: 'active', paymentEligibility: true })).toBe('supplier_not_ready');
    expect(supplierReadinessIssue({ supplierCode: '1', supplierStatus: 'pending', paymentEligibility: true })).toBe('supplier_not_active');
    expect(supplierReadinessIssue({ supplierCode: '1', supplierStatus: 'active', paymentEligibility: false })).toBe('payments_not_enabled');
    expect(supplierReadinessIssue({ supplierCode: '1', supplierStatus: 'active', paymentEligibility: true, platformStatus: 'suspended' })).toBe('supplier_not_ready');
  });
});

describe('fee tier split', () => {
  it('standard: 100.00 base pays the seller 95.00 and charges 103.60', () => {
    const price = priceOrderItem(10000, STANDARD_PRICING);
    expect(price.totalMinor).toBe(10360);
    expect(price.serviceFeeMinor).toBe(360);
    expect(price.commissionMinor).toBe(500);
    expect(price.vendorShareMinor).toBe(9500);
  });

  it('bulk: 100.00 base pays the seller 97.00 and charges 102.60', () => {
    const price = priceOrderItem(10000, BULK_PRICING);
    expect(price.totalMinor).toBe(10260);
    expect(price.serviceFeeMinor).toBe(260);
    expect(price.commissionMinor).toBe(300);
    expect(price.vendorShareMinor).toBe(9700);
  });

  it('keeps share + commission on the base and total on base + fee', () => {
    for (const rates of [STANDARD_PRICING, BULK_PRICING]) {
      for (const base of [1, 7, 99, 12345, 999999]) {
        const price = priceOrderItem(base, rates);
        expect(price.vendorShareMinor + price.commissionMinor).toBe(base);
        expect(price.vendorShareMinor + price.commissionMinor + price.serviceFeeMinor).toBe(price.totalMinor);
        expect(price.vendorShareMinor).toBeLessThanOrEqual(price.totalMinor);
      }
    }
  });
});
