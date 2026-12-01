// wait-ready.mjs — block until the harness Postgres accepts connections.
import { Client } from 'pg';

const PGHOST = process.env.PGHOST || '127.0.0.1';
const PGPORT = process.env.PGPORT || 55432;
const deadline = Date.now() + 60_000;

while (Date.now() < deadline) {
  const client = new Client({ host: PGHOST, port: PGPORT, user: 'postgres', database: 'postgres' });
  try {
    await client.connect();
    await client.end();
    console.log(`Postgres is ready on ${PGHOST}:${PGPORT}.`);
    process.exit(0);
  } catch {
    await client.end().catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

console.error(`Postgres did not accept connections on ${PGHOST}:${PGPORT} within 60s.`);
process.exit(1);
