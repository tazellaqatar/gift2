# Payment/refund reconciliation harness (Postgres)

Embedded-Postgres harness that applies **every** migration in
`supabase/migrations/` and then runs two end-to-end reconciliation checks:

- `scenario.mjs` — standard tier (3.6% customer / 5.0% seller commission on the
  base amount): sale credits the seller 95.00 on a 100.00 base, a full refund
  nets the seller ledger back to 0, and the admin totals reconcile.
- `bulk.mjs` — bulk tier (2.6% / 3.0%): a real `bulk_checkout_create` call,
  record → confirm with a gateway fee → full refund, asserting the split
  reverses to zero.

Both scripts exit non-zero on the first failed assertion.

## CI

`.github/workflows/db.yml` runs this harness in the `reconciliation` job on every
pull request and on pushes to `main`: it installs the harness, boots the
embedded server, waits for it with `wait-ready.mjs`, applies all migrations and
runs `scenario.mjs` then `bulk.mjs`. A single failing assertion fails the job.

## Prerequisites

- Node 18+.
- `npm install` inside this directory (installs `pg` and `embedded-postgres`).
  `node_modules/` is gitignored; the embedded Postgres binaries are large, so
  install them locally rather than committing them.

## Run order

The server must be running **before** the scripts connect. Two options:

### A. Embedded Postgres (no system install)

```bash
cd tests/pgharness
npm install
# 1. boot the embedded server (data dir: tests/pgharness/.pgdata, port 55432)
PGDATA="$(pwd)/.pgdata" node boot.mjs
# 2. in another shell: apply the shim + all 171 migrations
SHIM="$(pwd)/shim.sql" node run.mjs "$(pwd)/../../supabase/migrations"
# 3. standard tier scenario
node scenario.mjs
# 4. bulk tier scenario
node bulk.mjs
```

`boot.mjs` keeps the server alive; kill it (Ctrl-C) when done. `run.mjs`
drops and recreates the `gc` database, so re-running it resets state — run
`scenario.mjs`/`bulk.mjs` against a fresh migrate, not a second time on the
same database (the fixtures are not idempotent).

### B. An existing Postgres (CI / staging)

Point the scripts at any Postgres 14+ that can run the migrations. The shim
provides the `auth`/`storage` stand-ins Supabase migrations expect:

```bash
export PGHOST=127.0.0.1
export PGPORT=5432
export PGUSER=postgres
SHIM=tests/pgharness/shim.sql node tests/pgharness/run.mjs supabase/migrations
node tests/pgharness/scenario.mjs
node tests/pgharness/bulk.mjs
```

`tests/db/apply-migrations.mjs` is the equivalent for the vitest money-path
tests; it applies the same bootstrap + migrations against `TEST_DATABASE_URL`.

## What each script proves

- `run.mjs` — every `supabase/migrations/*.sql` applies cleanly (stops at the
  first failure unless `KEEP_GOING=1`).
- `scenario.mjs` — standard tier: invoice 103.60 / seller 95.00 / platform 8.60
  on a 100.00 base; `sum(Suppliers.InvoiceShare) === InvoiceValue`;
  `ProposedDepositShare <= InvoiceShare`; gateway fee + net revenue reconcile;
  a full refund leaves the seller ledger at 0 with sale +9500 / refund -9500;
  `admin_payment_totals` reconciles before and after the refund.
- `bulk.mjs` — bulk tier: 102.60 / 97.00 / 5.60 on a 100.00 base; tier and
  rates persisted on `orders`/`order_items`; allocation reconciles; a full
  refund leaves the seller ledger at 0 with sale +9700 / refund -9700.

## Notes

- The harness is **scratch state**: it creates users, vendors, products and
  offers on every run. Do not point it at a database you care about.
- `scenario.mjs`/`bulk.mjs` are not idempotent — always re-run `run.mjs`
  (with `SHIM`) first.
- The migration files under `supabase/migrations/` are the source of truth;
  the harness only proves they apply and that the SQL behaves as documented.
EOF
echo ok