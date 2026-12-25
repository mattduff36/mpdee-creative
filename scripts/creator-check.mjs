import assert from 'node:assert/strict';
import pg from 'pg';
import { creatorService } from '../src/lib/creator.ts';
import { randomUUID } from 'node:crypto';
if (!process.env.CREATOR_TEST_DB || process.env.VERCEL)
  throw Error('Use an isolated fixture database');
const pool = new pg.Pool({ connectionString: process.env.CREATOR_TEST_DB, max: 4 });
const origin = 'https://fixture.invalid';
const prefix = randomUUID();
const inbox = new Map();
let available = true;
const handle = creatorService(
  pool,
  origin,
  randomUUID() + randomUUID(),
  async () => available,
  async (email, code) => inbox.set(email, code),
);
const A = prefix + 'a@example.com',
  B = prefix + 'b@example.com';
const call = async (user, payload, expected = 200, source = origin) => {
  const body = JSON.stringify(payload);
  const r = await handle(
    new Request(origin + '/api/creator', {
      method: body ? 'POST' : 'GET',
      headers: {
        cookie: user.cookie || '',
        origin: source,
        'content-type': 'application/json',
        'content-length': String(body?.length || 0),
        'x-real-ip': prefix,
      },
      body,
    }),
  );
  if (r.status !== expected)
    console.log(payload?.op || 'get', 'expected', expected, 'received', r.status);
  assert.equal(r.status, expected);
  if (r.headers.get('set-cookie')) {
    assert.match(r.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(r.headers.get('set-cookie'), /Secure/i);
    user.cookie = r.headers
      .getSetCookie()
      .map((x) => x.split(';')[0])
      .join('; ');
  }
  return r.json();
};
const a = {},
  b = {},
  c = {};
async function login(user, email) {
  await call(user, { op: 'code', email });
  assert(inbox.has(email));
  const otp = inbox.get(email);
  await call(user, { op: 'verify', email, otp: otp === '00000000' ? '11111111' : '00000000' }, 401);
  await call(user, { op: 'verify', email, otp });
  await call({}, { op: 'verify', email, otp }, 401);
  const info = await call(user);
  assert.equal(info.email, email);
  assert(info.signed);
  return info.actor;
}
try {
  assert.equal((await call(a)).signed, false);
  await call(a, { op: 'export', actor: 'a' }, 401);
  await call(a, { op: 'code', email: A }, 403, 'https://wrong.invalid');
  await call(a, { op: 'code', email: 'admin@mpdee.co.uk' }, 400);
  available = false;
  assert.equal((await call(a)).available, false);
  available = true;
  const x = await login(a, A),
    y = await login(b, B);
  const data = {
    title: 'Private',
    idea: 'Demo',
    kind: 'Tutorial',
    style: 'Sunset',
    colour: '#ffffff',
    words: ['1', '2', '3'],
    ratio: 'Vertical',
    fit: 'Fit',
    start: 0,
    end: 3,
    notes: { YouTube: '', Facebook: '', Instagram: '', TikTok: '' },
    network: 'Instagram',
    source: false,
  };
  const save = { op: 'save', actor: x, data };
  await call(a, { ...save, data: { ...data, owner_id: y } }, 400);
  const first = (await call(a, save)).projects[0];
  const update = { ...save, id: first.id, revision: first.revision };
  await call(b, update, 403);
  await call(b, { ...update, actor: y }, 409);
  await call(b, { op: 'remove', id: first.id, actor: y, revision: 1 }, 409);
  assert.equal((await call(b, { op: 'export', actor: y })).projects.length, 0);
  const changed = await call(a, { ...update, data: { ...data, title: 'Edited' } });
  assert.equal(changed.projects[0].data.title, 'Edited');
  await call(a, update, 409);
  for (let i = 0; i < 4; i++) await call(a, save);
  await call(a, save, 409);
  assert.equal(
    (await call(a, { op: 'remove', id: first.id, actor: x, revision: 2 })).projects.length,
    4,
  );
  await pool.query(
    'update creator_session set "expiresAt"=now()-interval \'2 minutes\' where "userId"=$1',
    [y],
  );
  await call(b, { op: 'export', actor: y }, 401);
  await login(c, A);
  await call(c, { op: 'revoke', actor: x });
  await call(a, save, 401);
  await call(c, save, 401);
  await login(b, B);
  await call(b, { op: 'delete', actor: y });
  assert.equal((await call(b)).signed, false);
  console.log(
    'PASS email verification, wrong code, replay, anonymous, cross-origin, owner exclusion, isolation, CRUD, stale edits, quota, export, expiry, revocation and deletion',
  );
} finally {
  await pool.query('delete from creator_user where email=any($1)', [[A, B]]);
  await pool.query('delete from creator_verification where identifier=any($1)', [
    [A, B].map((x) => 'sign-in-otp-' + x),
  ]);
  await pool.end();
}
