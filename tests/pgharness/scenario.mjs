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

const admin = '11111111-1111-4111-8111-111111111111';
const vendorA = '22222222-2222-4222-8222-222222222222';
const buyer = '33333333-3333-4333-8333-333333333333';
const order1 = '44444444-4444-4444-8444-444444444444';
const order2 = '55555555-5555-4555-8555-555555555555';

await q(`insert into auth.users (id, email) values ($1,'admin@test'),($2,'buyer@test'),($3,'owner@test')`, [admin, buyer, vendorA]);
// Bootstrap the admin exactly the way service_role does in production.
await q(`select set_config('request.jwt.claim.role', 'service_role', false)`);
await q(`select set_config('request.jwt.claim.sub', $1, false)`, [admin]);

await q(`insert into public.profiles (id, full_name, email, is_admin) values ($1,'Admin','admin@test',true)
  on conflict (id) do update set is_admin = true`, [admin]);
await q(`update public.user_roles set role = 'admin' where user_id = $1`, [admin]);
await q(`select set_config('request.jwt.claim.role', 'authenticated', false)`);
await q(`insert into public.vendors (id, owner_id, name, status, myfatoorah_supplier_code)
         values ($1, $2, 'Supplier A', 'approved', 'SUP-A')`, [vendorA, vendorA]);

// ---- Standard tier: base 100.00, customer 3.6% (3.60), vendor 5% (5.00) ----
await q(`insert into public.orders
  (id, buyer_id, order_ref, currency, subtotal_minor, fee_minor, total_minor,
   status, payment_status, payment_provider, payment_reference,
   pricing_tier, customer_fee_rate, vendor_fee_rate)
  values ($1,$2,'TEST-STD','QAR',10000,360,10360,'pending','unpaid','myfatoorah','test:std','standard',3.6,5)`,
  [order1, buyer]);
await q(`insert into public.order_items
  (order_id, vendor_id, quantity, unit_price_minor, service_fee_minor, total_minor, commission_minor, vendor_share_minor)
  values ($1,$2,1,10000,360,10360,500,9500)`, [order1, vendorA]);

await q(`select public.myfatoorah_payment_recorded($1,'INV-STD','https://x/pay','https://x/pay','SUP-A','{}'::jsonb)`, [order1]);
let alloc = (await q(`select a.invoice_share_minor, a.proposed_deposit_share_minor, a.base_amount_minor
  from public.myfatoorah_payment_allocations a join public.myfatoorah_payments p on p.id=a.payment_id
  where p.order_id=$1`, [order1])).rows[0];
check('allocation invoice/deposit/base (100.00 base, standard)', [Number(alloc.invoice_share_minor), Number(alloc.proposed_deposit_share_minor), Number(alloc.base_amount_minor)], [10360, 9500, 10000]);
check('sum(deposit) <= invoice', Number(alloc.proposed_deposit_share_minor) <= Number(alloc.invoice_share_minor), true);

// Idempotency: a retried _recorded callback must not duplicate the payment row or touch the ledger.
const ledBeforeDupRec = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n from public.financial_ledger where vendor_id=$1`, [vendorA])).rows[0];
const payCountBeforeDup = (await q(`select count(*)::int n from public.myfatoorah_payments where order_id=$1`, [order1])).rows[0].n;
await q(`select public.myfatoorah_payment_recorded($1,'INV-STD','https://x/pay','https://x/pay','SUP-A','{}'::jsonb)`, [order1]);
const ledAfterDupRec = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n from public.financial_ledger where vendor_id=$1`, [vendorA])).rows[0];
const payCountAfterDup = (await q(`select count(*)::int n from public.myfatoorah_payments where order_id=$1`, [order1])).rows[0].n;
check('idempotent _recorded: ledger sum unchanged', Number(ledAfterDupRec.s), Number(ledBeforeDupRec.s));
check('idempotent _recorded: ledger count unchanged', ledAfterDupRec.n, ledBeforeDupRec.n);
check('idempotent _recorded: single payment row', payCountAfterDup, payCountBeforeDup);

await q(`select public.myfatoorah_payment_confirmed($1,'PAY-STD',
  '{"Fees":[{"Amount":"0.30"}]}'::jsonb,
  '[{"SupplierCode":"SUP-A","DepositShare":95.00,"ProposedDepositShare":95.00}]'::jsonb)`, [order1]);
let pay = (await q(`select payment_status, amount_minor, gateway_fee_minor, platform_net_minor
  from public.myfatoorah_payments where order_id=$1`, [order1])).rows[0];
check('confirmed payment status', pay.payment_status, 'paid');
check('gateway fee / platform net', [Number(pay.gateway_fee_minor), Number(pay.platform_net_minor)], [30, 830]);
let led = (await q(`select coalesce(sum(amount_minor),0)::bigint s from public.financial_ledger where vendor_id=$1`, [vendorA])).rows[0];
check('vendor ledger credited net share after sale', Number(led.s), 9500);

// Idempotency: a retried _confirmed callback must not double-credit the ledger.
const ledBeforeDupConf = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n from public.financial_ledger where vendor_id=$1`, [vendorA])).rows[0];
await q(`select public.myfatoorah_payment_confirmed($1,'PAY-STD',
  '{"Fees":[{"Amount":"0.30"}]}'::jsonb,
  '[{"SupplierCode":"SUP-A","DepositShare":95.00,"ProposedDepositShare":95.00}]'::jsonb)`, [order1]);
const ledAfterDupConf = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n from public.financial_ledger where vendor_id=$1`, [vendorA])).rows[0];
check('idempotent _confirmed: ledger sum unchanged', Number(ledAfterDupConf.s), Number(ledBeforeDupConf.s));
check('idempotent _confirmed: ledger count unchanged', ledAfterDupConf.n, ledBeforeDupConf.n);

let totals = (await q(`select public.admin_payment_totals() t`)).rows[0].t;
check('admin totals after sale', [totals.payments, totals.invoice_minor, totals.deposit_minor, totals.gateway_fee_minor, totals.platform_net_minor],
  [1, 10360, 9500, 30, 830]);
check('totals reconcile: invoice - deposit - gateway = net',
  totals.invoice_minor - totals.deposit_minor - totals.gateway_fee_minor, totals.platform_net_minor);

// ---- A payment recorded before the new column existed (platform_net_minor NULL) ----
await q(`insert into public.orders
  (id, buyer_id, order_ref, currency, subtotal_minor, fee_minor, total_minor,
   status, payment_status, payment_provider, payment_reference, paid_at)
  values ($1,$2,'TEST-LEGACY','QAR',20000,720,20720,'paid','paid','myfatoorah','test:legacy',now())`,
  [order2, buyer]);
await q(`insert into public.order_items
  (order_id, vendor_id, quantity, unit_price_minor, service_fee_minor, total_minor, commission_minor, vendor_share_minor)
  values ($1,$2,1,20000,720,20720,1000,19000)`, [order2, vendorA]);
const legacyPay = (await q(`insert into public.myfatoorah_payments
  (order_id, vendor_id, supplier_code, invoice_id, amount_minor, payment_status, paid_at, gateway_fee_minor, platform_net_minor)
  values ($1,$2,'SUP-A','INV-LEGACY',20720,'paid',now(),60,null) returning id`, [order2, vendorA])).rows[0].id;
await q(`insert into public.myfatoorah_payment_allocations
  (payment_id, supplier_code, invoice_share_minor, deposit_share_minor)
  values ($1,'SUP-A',20720,19000)`, [legacyPay]);

totals = (await q(`select public.admin_payment_totals() t`)).rows[0].t;
check('legacy payment nets from invoice - deposits - gateway',
  [Number(totals.platform_net_minor), Number(totals.invoice_minor) - Number(totals.deposit_minor) - Number(totals.gateway_fee_minor)],
  [2490, 2490]);

// ---- A payment predating both new columns: no gateway fee recorded either ----
const order3 = '66666666-6666-4666-8666-666666666666';
await q(`insert into public.orders
  (id, buyer_id, order_ref, currency, subtotal_minor, fee_minor, total_minor,
   status, payment_status, payment_provider, payment_reference, paid_at)
  values ($1,$2,'TEST-OLD','QAR',10000,0,10000,'paid','paid','myfatoorah','test:old',now())`,
  [order3, buyer]);
await q(`insert into public.order_items
  (order_id, vendor_id, quantity, unit_price_minor, service_fee_minor, total_minor, commission_minor, vendor_share_minor)
  values ($1,$2,1,10000,0,10000,500,9500)`, [order3, vendorA]);
const oldPay = (await q(`insert into public.myfatoorah_payments
  (order_id, vendor_id, supplier_code, invoice_id, amount_minor, payment_status, paid_at)
  values ($1,$2,'SUP-A','INV-OLD',10000,'paid',now()) returning id`, [order3, vendorA])).rows[0].id;
await q(`insert into public.myfatoorah_payment_allocations
  (payment_id, supplier_code, invoice_share_minor, deposit_share_minor)
  values ($1,'SUP-A',10000,9500)`, [oldPay]);

totals = (await q(`select public.admin_payment_totals() t`)).rows[0].t;
check('legacy payment with NULL gateway fee nets amount - deposits',
  [Number(totals.platform_net_minor), Number(totals.gateway_fee_minor)], [2990, 90]);

// ---- Full refund of the standard payment ----
await q(`select public.myfatoorah_payment_refunded($1, 10360, 'REF-STD', 'completed', '{"RefundId":"R1"}'::jsonb)`, [order1]);
led = (await q(`select coalesce(sum(amount_minor),0)::bigint s, count(*)::int n
  from public.financial_ledger where vendor_id=$1`, [vendorA])).rows[0];
check('vendor ledger nets to zero after full refund (sale +9500, refund -9500)', [Number(led.s), led.n], [0, 2]);
let refundRows = (await q(`select entry_type, sum(amount_minor)::bigint s from public.financial_ledger
  where vendor_id=$1 group by entry_type order by entry_type`, [vendorA])).rows;
check('ledger entries by type', refundRows.map(r => [r.entry_type, Number(r.s)]), [['refund', -9500], ['sale', 9500]]);

let orderAfter = (await q(`select status::text, payment_status::text from public.orders where id=$1`, [order1])).rows[0];
check('order and payment marked refunded', [orderAfter.status, orderAfter.payment_status], ['refunded', 'refunded']);
pay = (await q(`select payment_status, platform_net_minor from public.myfatoorah_payments where order_id=$1`, [order1])).rows[0];
check('historical platform net preserved on refunded payment', [pay.payment_status, Number(pay.platform_net_minor)], ['refunded', 830]);

totals = (await q(`select public.admin_payment_totals() t`)).rows[0].t;
check('admin totals after refund', [totals.payments, totals.refunded_payments, totals.invoice_minor, totals.deposit_minor, totals.gateway_fee_minor, totals.platform_net_minor, totals.refunds_minor],
  [2, 1, 30720, 28500, 60, 2160, 10360]);

const balances = (await q(`select (select coalesce(sum(amount_minor),0) from public.financial_ledger where vendor_id=$1) ledger,
  (select balance_minor from public.vendor_financial_balances where vendor_id=$1) balance`, [vendorA])).rows[0];
check('vendor balance table matches ledger', [Number(balances.ledger), balances.balance === null ? null : Number(balances.balance)], [0, 0]);

console.log(failures ? `\n${failures} assertion(s) FAILED` : '\nall assertions passed');
await c.end();
process.exit(failures ? 1 : 0);
