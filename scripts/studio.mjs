import pg from "pg";
import { getMigrations } from "better-auth/db/migration";
import { randomUUID } from "node:crypto";
if (!process.env.DATABASE_URL?.includes(".neon.tech/"))
  throw Error("Dedicated Neon URL required");
const database = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  const m = await getMigrations({
    database,
    rateLimit: { enabled: true, storage: "database" },
  });
  if (m.unsafeChanges?.length) throw Error("Review migration");
  await m.runMigrations();
  await database.query(
    `insert into "user"(id,name,email,"emailVerified","createdAt","updatedAt") values($1,'MPDEE','admin@mpdee.co.uk',true,now(),now()) on conflict(email) do nothing`,
    [randomUUID()],
  );
  await database.query(`
create table if not exists studio_channel(id text primary key, snapshot jsonb, seen timestamptz, settings jsonb not null default '{}');
insert into studio_channel(id) values('UC164fBTC5cPGU3bjyEcFbPA') on conflict do nothing;
create table if not exists studio_history(channel text references studio_channel,day date,metrics jsonb,primary key(channel,day));
create table if not exists studio_jobs(id uuid primary key,channel text references studio_channel,kind text,payload text,status text default 'queued',message text default '',created timestamptz default now(),updated timestamptz default now());
create table if not exists studio_events(id bigint generated always as identity primary key,channel text references studio_channel,at timestamptz default now(),message text);
`);
  console.log("Studio schema ready");
} finally {
  await database.end();
}
