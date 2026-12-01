import { Client } from 'pg';
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const db = process.env.DB || 'gc';
const PGHOST = process.env.PGHOST || '127.0.0.1';
const PGPORT = process.env.PGPORT || 55432;
const admin = new Client({ host: PGHOST, port: PGPORT, user: 'postgres', database: 'postgres' });
await admin.connect();
if (!process.env.NORESET) {
  await admin.query(`drop database if exists ${db} with (force)`);
}
await admin.query(`create database ${db}`);
await admin.end();
const c = new Client({ host: PGHOST, port: PGPORT, user: 'postgres', database: db });
await c.connect();
if (process.env.SHIM) await c.query(fs.readFileSync(process.env.SHIM, 'utf8'));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
let failed = 0;
for (const f of files) {
  const sql = fs.readFileSync(path.join(dir, f), 'utf8');
  try { await c.query(sql); if (process.env.VERBOSE) console.log('ok   ', f); }
  catch (e) { console.log('FAIL', f, '\n   ', e.message); failed++; if (!process.env.KEEP_GOING) break; }
}
console.log(failed ? `${failed} file(s) failed` : `all ${files.length} migrations applied`);
await c.end();
process.exit(failed ? 1 : 0);
