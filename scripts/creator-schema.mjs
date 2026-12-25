// Explicitly additive. No changes to the existing owner schema.
import { passkey } from '@better-auth/passkey';
import pg from 'pg';
import { getMigrations } from 'better-auth/db/migration';
const url = process.env.DATABASE_URL;
if (!url || !new URL(url).hostname.endsWith('.neon.tech')) throw Error('Expected Neon');
const pool = new pg.Pool({ connectionString: url, max: 2 });
try {
  const config = {
    database: pool,
    plugins: [passkey({ schema: { passkey: { modelName: 'creator_key' } } })],
    user: { modelName: 'creator_user' },
    session: { modelName: 'creator_session' },
    account: { modelName: 'creator_account' },
    verification: { modelName: 'creator_verification' },
    rateLimit: { enabled: true, storage: 'database', modelName: 'creator_rate' },
  };
  const m = await getMigrations(config);
  const sql = await m.compileMigrations();
  if (
    m.unsafeChanges?.length ||
    m.toBeAdded.length ||
    sql
      .split(';')
      .some(
        (statement) =>
          statement.trim() &&
          !/^create (table "creator_|(unique )?index "[^"]+" on "creator_)/i.test(statement.trim()),
      )
  )
    throw Error('Unexpected schema change');
  if (process.argv[2] === 'inspect') {
    console.log(sql);
  } else {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query("SET LOCAL lock_timeout='3s'");
      await c.query(sql);
      await c.query(`
 create unique index if not exists creator_key_unique on creator_key("credentialID");
 create table if not exists creator_link(
 owner_id text primary key references creator_user(id) on delete cascade,
 session_id text not null references creator_session(id) on delete cascade,
 state_hash text unique, sealed text not null, expires timestamptz not null);
 create table if not exists creator_delivery(
 owner_id text not null references creator_user(id) on delete cascade,
 channel text not null, digest text not null, result text not null, receipt text,
 created timestamptz default now(), primary key(owner_id,channel,digest));
 create table if not exists creator_project(
 id uuid primary key, owner_id text not null references creator_user(id) on delete cascade,
 revision integer not null default 1, data jsonb not null check(octet_length(data::text)<=16384),
 updated timestamptz not null default now());
 alter table creator_project add column if not exists journal jsonb not null default '[]'::jsonb check(jsonb_typeof(journal)='array' and jsonb_array_length(journal)<=8 and octet_length(journal::text)<=16384);
 create table if not exists creator_intent(
 id uuid primary key, owner_id text not null references creator_user(id) on delete cascade,
 project uuid not null references creator_project(id) on delete cascade,
 revision integer not null, fingerprint text not null, due timestamptz not null,
 payload jsonb not null check(octet_length(payload::text)<=16384),
 created timestamptz not null default now(), cancelled timestamptz,
 unique(owner_id,fingerprint));
 create index if not exists creator_intent_due on creator_intent(owner_id,due);
 create index if not exists creator_project_by_owner on creator_project(owner_id);
 create table if not exists creator_budget(
 key text primary key, expires timestamptz not null, hits integer not null);
 create index if not exists creator_budget_expiry on creator_budget(expires);
 `);
      await c.query('COMMIT');
      console.log('Creator schema ready');
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  }
} finally {
  await pool.end();
}
