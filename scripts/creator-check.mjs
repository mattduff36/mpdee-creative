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
        'x-real-ip': user === b ? prefix + '-b' : prefix,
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
    style: 'Shopfront',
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
  const accessKey = { op: 'device', actor: x, id: first.id };
  await call({}, accessKey, 401);
  await call(b, accessKey, 403);
  await call(b, { ...accessKey, actor: y }, 404);
  const privateKey = (await call(a, accessKey)).key;
  assert.match(privateKey, /^[0-9a-f]{64}$/);
  assert(!JSON.stringify(await call(a, { op: 'export', actor: x })).includes(privateKey));
  const update = { ...save, id: first.id, revision: first.revision };
  await call(b, update, 403);
  await call(b, { ...update, actor: y }, 409);
  await call(b, { op: 'remove', id: first.id, actor: y, revision: 1 }, 409);
  assert.equal((await call(b, { op: 'export', actor: y })).projects.length, 0);
  await call(a, { ...update, data: { ...data, secondary: 'invalid' } }, 400);
  await call(a, { ...update, data: { ...data, photos: ['private'] } }, 400);
  const changed = await call(a, {
    ...update,
    data: { ...data, title: 'Edited', style: 'Brand photos', secondary: '#123456' },
  });
  assert.equal(changed.projects[0].data.secondary, '#123456');
  assert.equal(changed.projects[0].data.style, 'Brand photos');
  assert.equal(changed.projects[0].data.title, 'Edited');
  await call(a, update, 409);
  const entry = {
    network: 'YouTube',
    status: 'Published',
    date: '2024-10-10',
    url: 'https://youtu.be/abcdefghijk',
    observed: '2024-10-11',
    views: 0,
    reach: null,
    engagement: 2,
    clicks: null,
    currency: 'GBP',
    settled: 10000,
    refunds: 1000,
    costs: 1000,
    paidOn: '2024-10-12',
    reference: 'ROW-1',
    confirmed: true,
  };
  const log = { op: 'journal', id: first.id, revision: 2, actor: x, journal: [entry] };
  await call({}, log, 401);
  await call(b, log, 403);
  await call(b, { ...log, actor: y }, 409);
  for (const bad of [
    { url: 'https://youtube.com.example.invalid/shorts/abcdefghijk' },
    { network: 'Facebook' },
    { reference: '' },
    { views: -1 },
    { settled: 0.1 },
    { refunds: null },
    { confirmed: false },
    { paidOn: '2023-01-01' },
    { date: '2024-02-30' },
    { provider: true },
    { status: 'Drafted' },
  ])
    await call(a, { ...log, journal: [{ ...entry, ...bad }] }, 400);
  await call(a, { ...log, journal: Array(9).fill(entry) }, 400);
  const committed = await call(a, log);
  assert.deepEqual(committed.projects[0].journal, [entry]);
  await call(a, log, 409);
  const second = (await call(a, { ...save, data: { ...data, style: 'Dressing' } })).projects.find(
    (p) => p.id !== first.id,
  );
  assert.notEqual((await call(a, { ...accessKey, id: second.id })).key, privateKey);
  assert.equal((await call(a, accessKey)).key, privateKey);
  const other = { ...log, id: second.id, revision: 1 };
  await call(
    a,
    {
      ...other,
      journal: [{ ...entry, url: 'https://youtube.com/shorts/abcdefghijk', reference: 'new' }],
    },
    422,
  );
  await call(
    a,
    { ...other, journal: [{ ...entry, url: 'https://youtu.be/klmnopqrstA', reference: 'row-1' }] },
    422,
  );
  const separate = (await call(b, { ...save, actor: y })).projects[0];
  assert.deepEqual(separate.journal, []);
  assert.equal((await call(b, { ...other, id: separate.id, actor: y })).projects.length, 1);
  const exported = await call(a, { op: 'export', actor: x });
  assert.deepEqual(exported.projects.find((p) => p.id === first.id).journal, [entry]);
  await call(a, { ...update, revision: 3 });
  assert.deepEqual((await call(a)).projects.find((p) => p.id === first.id).journal, [entry]);
  for (const style of ['Detour', 'Task lamp', 'Quarters']) {
    await call(a, { ...save, data: { ...data, style } });
  }
  assert.deepEqual((await call(a)).projects.map((p) => p.data.style).sort(), [
    'Detour',
    'Dressing',
    'Quarters',
    'Shopfront',
    'Task lamp',
  ]);
  await call(a, save, 409);
  assert.equal(
    (await call(a, { op: 'remove', id: first.id, actor: x, revision: 4 })).projects.length,
    4,
  );
  await pool.query(
    'update creator_session set "expiresAt"=now()-interval \'2 minutes\' where "userId"=$1',
    [y],
  );
  await call(b, { op: 'export', actor: y }, 401);
  await call(b, { ...other, id: separate.id, actor: y }, 401);
  await call(a, accessKey, 404);
  console.log(
    'PASS private key gating, stable restore, project separation, deletion and export exclusion',
  );
  await login(c, A);
  await call(c, { op: 'revoke', actor: x });
  await call(a, save, 401);
  await call(c, save, 401);
  await login(b, B);
  await call(b, { op: 'delete', actor: y });
  assert.equal((await call(b)).signed, false);
  assert.equal(
    (
      await pool.query('select id from creator_project where id=any($1::uuid[])', [
        [first.id, separate.id],
      ])
    ).rowCount,
    0,
  );
  console.log(
    'PASS journal tenant isolation, duplicate URL/reference, conflicting writes, invalid dates/money, quota, export, script preservation, expiry and cascade',
  );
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
