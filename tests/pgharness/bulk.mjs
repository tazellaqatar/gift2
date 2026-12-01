// Bulk tier end-to-end: real bulk_checkout_create (2.6% customer / 3% vendor on
// base), then record, confirm with a gateway fee, then a full refund.
import { Client } from 'pg';

const PGHOST = process.env.PGHOST || '127.0.0.1';
const PGPORT = process.env.PGPORT || 55432;
const c = new Client({ host: PGHOST, port: PGPORT, user: 'postgres', database: 'gc' });
await c.connect();
const q = (sql, params) => c.query(sql, params);
let failures = 0;
const check = (label, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${ok ? '= ' + JSON.stringify(actual) : 'got ' + JSON.stringify(actual) + ' expected ' + JSON.stringify(expected)}`);
};

const vendorB = '77777777-7777-4777-8777-777777777777';
const buyerBiz = '88888888-8888-4888-8888-888888888888';
const productId = '99999999-9999-4999-8999-999999999999';
const offerId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

await q(`insert into auth.users (id, email) values ($1,'bulkbuyer@test'),($2,'ownerb@test')`, [buyerBiz, vendorB]);
await q(`insert into public.business_accounts (user_id, company_name, contact_name, business_email, status)
         values ($1,'Bulk Co','Bulk Buyer','bulkbuyer@test','approved')`, [buyerBiz]);
await q(`insert into public.vendors (id, owner_id, name, status, myfatoorah_supplier_code,
           myfatoorah_supplier_status, payment_eligibility)
         values ($1,$1,'Supplier B','approved','SUP-B','Active',true)`, [vendorB]);
await q(`insert into public.products (id, vendor_id, title, min_amount_minor, max_amount_minor, currency, is_active)
         values ($1,$2,'Bulk Card',1000,500000,'QAR',true)`, [productId, vendorB]);
await q(`insert into public.bulk_offers
   (id, vendor_id, product_id, title, face_value_minor, base_unit_price_minor, currency,
    min_quantity, available_quantity, status, enabled)
   values ($1,$2,$3,'Bulk Card 100',10000,10000,'QAR',1,100,'active',true)`, [offerId, vendorB, productId]);

// The buyer, exactly as the browser calls the RPC.
await q(`select set_config('request.jwt.claim.sub', $1, false)`, [buyerBiz]);
await q(`select set_config('request.jwt.claim.role', 'authenticated', false)`);
const bulk = (await q(`select public.bulk_checkout_create($1::jsonb, 'bulk-harness-1') r`,
  [JSON.stringify([{ offerId, quantity: 1 }])])).rows[0].r;
const orderId = bulk.checkoutOrderId;
check('bulk checkout total (100.00 base + 2.60 customer fee)', Number(bulk.totalMinor), 10260);
check('bulk checkout response no longer duplicates the split', 'suppliers' in bulk, false);

// The order lines are what createInvoiceForOrder builds Suppliers[] from.
let line = (await q(`select sum(unit_price_minor)::bigint base, sum(service_fee_minor)::bigint fee,
    sum(total_minor)::bigint total, sum(commission_minor)::bigint commission, sum(vendor_share_minor)::bigint share
  from public.order_items where order_id=$1`, [orderId])).rows[0];
check('bulk order line split (base / fee / total / commission / seller)',
  [Number(line.base), Number(line.fee), Number(line.total), Number(line.commission), Number(line.share)],
  [10000, 260, 10260, 300, 9700]);

let row = (await q(`select pricing_tier, customer_fee_rate::float8 cf, vendor_fee_rate::float8 vf,
    subtotal_minor, fee_minor, total_minor, payment_reference
  from public.orders where id=$1`, [orderId])).rows[0];
check('bulk order tier and rates persisted', [row.pricing_tier, row.cf, row.vf], ['bulk', 2.6, 3]);
check('bulk order base / customer fee / total', [Number(row.subtotal_minor), Number(row.fee_minor), Number(row.total_minor)], [10000, 260, 10260]);

row = (await q(`select total_paid_minor, platform_fee_minor, vendor_payable_minor,
    pricing_tier_snapshot->>'pricing_tier' tier,
    (pricing_tier_snapshot->>'service_fee_minor')::bigint fee,
    (pricing_tier_snapshot->>'commission_minor')::bigint commission,
    (pricing_tier_snapshot->>'proposed_deposit_share_minor')::bigint deposit
  from public.bulk_orders where checkout_order_id=$1`, [orderId])).rows[0];
check('bulk_orders money split', [Number(row.total_paid_minor), Number(row.platform_fee_minor), Number(row.vendor_payable_minor)], [10260, 560, 9700]);
check('bulk_orders snapshot split', [row.tier, Number(row.fee), Number(row.commission), Number(row.deposit)], ['bulk', 260, 300, 9700]);

// Invoice recording: allocation must reconcile with the order total.
await q(`select public.myfatoorah_payment_recorded($1,'INV-BULK','https://x/pay','https://x/pay','SUP-B','{}'::jsonb)`, [orderId]);
const alloc = (await q(`select a.invoice_share_minor, a.proposed_deposit_share_minor, a.base_amount_minor,
    (select sum(x.invoice_share_minor) from public.myfatoorah_payment_allocations x where x.payment_id=a.payment_id) sum_invoice,
    (select total_minor from public.orders where id=$1) order_total
  from public.myfatoorah_payment_allocations a join public.myfatoorah_payments p on p.id=a.payment_id
  where p.order_id=$1`, [orderId])).rows[0];
check('bulk allocation invoice / deposit / base (base 100.00)', [Number(alloc.invoice_share_minor), Number(alloc.proposed_deposit_share_minor), Number(alloc.base_amount_minor)], [10260, 9700, 10000]);
check('bulk invoice reconciles: sum(InvoiceShare) = order total', [Number(alloc.sum_invoice), Number(alloc.order_total)], [10260, 10260]);
check('bulk deposit never exceeds invoice share', Number(alloc.proposed_deposit_share_minor) <= Number(alloc.invoice_share_minor), true);

// Idempotency: a retried _recorded callback must not duplicate the payment row or touch the ledger.
const ledBeforeDupRecB = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n from public.financial_ledger where vendor_id=$1`, [vendorB])).rows[0];
const payCountBeforeDupB = (await q(`select count(*)::int n from public.myfatoorah_payments where order_id=$1`, [orderId])).rows[0].n;
await q(`select public.myfatoorah_payment_recorded($1,'INV-BULK','https://x/pay','https://x/pay','SUP-B','{}'::jsonb)`, [orderId]);
const ledAfterDupRecB = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n from public.financial_ledger where vendor_id=$1`, [vendorB])).rows[0];
const payCountAfterDupB = (await q(`select count(*)::int n from public.myfatoorah_payments where order_id=$1`, [orderId])).rows[0].n;
check('idempotent _recorded: ledger sum unchanged', Number(ledAfterDupRecB.s), Number(ledBeforeDupRecB.s));
check('idempotent _recorded: ledger count unchanged', ledAfterDupRecB.n, ledBeforeDupRecB.n);
check('idempotent _recorded: single payment row', payCountAfterDupB, payCountBeforeDupB);

// Confirmation with a 0.26 gateway fee, provider echoing the deposit.
await q(`select public.myfatoorah_payment_confirmed($1,'PAY-BULK',
  '{"Fees":[{"Amount":"0.26"}]}'::jsonb,
  '[{"SupplierCode":"SUP-B","DepositShare":97.00,"ProposedDepositShare":97.00}]'::jsonb)`, [orderId]);
let pay = (await q(`select payment_status, amount_minor, gateway_fee_minor, platform_net_minor
  from public.myfatoorah_payments where order_id=$1`, [orderId])).rows[0];
check('bulk payment status', pay.payment_status, 'paid');
check('bulk gateway fee / platform net (10260 - 9700 - 26)', [Number(pay.gateway_fee_minor), Number(pay.platform_net_minor)], [26, 534]);
let led = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n
  from public.financial_ledger where vendor_id=$1`, [vendorB])).rows[0];
check('bulk seller credited net 97.00 after sale', [Number(led.s), led.n], [9700, 1]);

// Idempotency: a retried _confirmed callback must not double-credit the ledger.
const ledBeforeDupConfB = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n from public.financial_ledger where vendor_id=$1`, [vendorB])).rows[0];
await q(`select public.myfatoorah_payment_confirmed($1,'PAY-BULK',
  '{"Fees":[{"Amount":"0.26"}]}'::jsonb,
  '[{"SupplierCode":"SUP-B","DepositShare":97.00,"ProposedDepositShare":97.00}]'::jsonb)`, [orderId]);
const ledAfterDupConfB = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n from public.financial_ledger where vendor_id=$1`, [vendorB])).rows[0];
check('idempotent _confirmed: ledger sum unchanged', Number(ledAfterDupConfB.s), Number(ledBeforeDupConfB.s));
check('idempotent _confirmed: ledger count unchanged', ledAfterDupConfB.n, ledBeforeDupConfB.n);

// The admin dashboard reads totals as an admin.
await q(`select set_config('request.jwt.claim.sub', $1, false)`, ['11111111-1111-4111-8111-111111111111']);
await q(`select set_config('request.jwt.claim.role', 'service_role', false)`);

let totals = (await q(`select public.admin_payment_totals() t`)).rows[0].t;
check('admin totals include the bulk sale', [Number(totals.payments), Number(totals.invoice_minor), Number(totals.deposit_minor), Number(totals.gateway_fee_minor), Number(totals.platform_net_minor)],
  [3, 40980, 38200, 86, 2694]);
check('bulk totals reconcile: invoice - deposit - gateway = net',
  Number(totals.invoice_minor) - Number(totals.deposit_minor) - Number(totals.gateway_fee_minor), Number(totals.platform_net_minor));

// Full refund reverses exactly the net that was credited.
await q(`select public.myfatoorah_payment_refunded($1, 10260, 'REF-BULK', 'completed', '{"RefundId":"R2"}'::jsonb)`, [orderId]);
led = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n
  from public.financial_ledger where vendor_id=$1`, [vendorB])).rows[0];
check('bulk seller ledger nets to zero after full refund', [Number(led.s), led.n], [0, 2]);
const byType = (await q(`select entry_type, sum(amount_minor)::bigint s from public.financial_ledger
  where vendor_id=$1 group by entry_type order by entry_type`, [vendorB])).rows;
check('bulk ledger entries by type (sale +9700, refund -9700)', byType.map(r => [r.entry_type, Number(r.s)]), [['refund', -9700], ['sale', 9700]]);
const refundMeta = (await q(`select metadata->>'seller_deducted_minor' deducted
  from public.financial_ledger where vendor_id=$1 and entry_type='refund'`, [vendorB])).rows[0];
check('bulk refund debited the net, not the gross (9700, not 10260)', Number(refundMeta.deducted), 9700);

const after = (await q(`select status::text s, payment_status::text p from public.orders where id=$1`, [orderId])).rows[0];
check('bulk order and payment marked refunded', [after.s, after.p], ['refunded', 'refunded']);
pay = (await q(`select payment_status, platform_net_minor from public.myfatoorah_payments where order_id=$1`, [orderId])).rows[0];
check('bulk platform net preserved on the refunded payment', [pay.payment_status, Number(pay.platform_net_minor)], ['refunded', 534]);

totals = (await q(`select public.admin_payment_totals() t`)).rows[0].t;
// A fully refunded payment leaves live collections (paid only) and is counted
// in refunded_payments / refunds_minor instead, so the bulk money is gone from
// net revenue while the refund is still visible in the ledger totals.
check('admin totals after the bulk refund: bulk sale no longer in live collections', [Number(totals.payments), Number(totals.refunded_payments), Number(totals.invoice_minor), Number(totals.deposit_minor), Number(totals.gateway_fee_minor), Number(totals.platform_net_minor), Number(totals.refunds_minor)],
  [2, 2, 30720, 28500, 60, 2160, 20620]);

const balance = (await q(`select (select coalesce(sum(amount_minor),0) from public.financial_ledger where vendor_id=$1) ledger,
  (select balance_minor from public.vendor_financial_balances where vendor_id=$1) balance`, [vendorB])).rows[0];
check('bulk vendor balance table matches the ledger', [Number(balance.ledger), balance.balance === null ? null : Number(balance.balance)], [0, 0]);

console.log(failures ? `\n${failures} bulk assertion(s) FAILED` : '\nall bulk assertions passed');
await c.end();
process.exit(failures ? 1 : 0);
