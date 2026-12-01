// boot.mjs — start embedded Postgres for the payment/refund harness.
import { default as EmbeddedPostgres } from 'embedded-postgres';

// Environment overrides (must be set *before* importing pg in child scripts).
const PGHOST = process.env.PGHOST || '127.0.0.1';
const PGPORT = process.env.PGPORT || 55432;
const PGDATA = process.env.PGDATA || `${process.cwd()}/tests/pgharness/.pgdata`;
const PGUSER = process.env.PGUSER || 'postgres';
const PGPASSWORD = process.env.PGPASSWORD || 'password';

async function main() {
  // Embedded-Postgres opts — only one cluster; data dir inside this repo.
  const pg = new EmbeddedPostgres({
    databaseDir: PGDATA,
    port: PGPORT,
    user: PGUSER,
    authMethod: 'trust',
    initdbFlags: ['--auth-local=trust', '--auth-host=trust'],
    createPostgresUser: false,
  });

  await pg.initialise();
  await pg.start();

  // The harness scripts call admin.query() to drop/recreate 'gc' and then apply migrations.
  // We don't do it here; run.mjs handles that. Just make sure 'gc' exists.
  try {
    await pg.createDatabase('gc');
    console.log('Created database "gc".');
  } catch (_) {
    // May already exist — OK.
  }

  console.log(`Embedded Postgres started on ${PGHOST}:${PGPORT} (data dir: ${PGDATA})`);
  console.log('Leave this process running; press Ctrl-C to stop the server.');

  // Keep the process (and therefore the server) alive until a signal arrives.
  await new Promise((resolve) => {
    process.on('SIGINT', resolve);
    process.on('SIGTERM', resolve);
  });
  try { await pg.stop(); } catch (_) {}
  process.exit(0);
}

main().catch((e) => {
  console.error('Failed to start embedded Postgres:', e);
  process.exit(1);
});
