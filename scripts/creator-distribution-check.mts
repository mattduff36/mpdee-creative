import assert from 'node:assert/strict';
import pg from 'pg';
import { randomUUID, createHash } from 'node:crypto';
import { creatorService } from '../src/lib/creator.ts';
import { registerHooks } from 'node:module';
registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './creatorClient' ? './creatorClient.ts' : specifier, context);
  },
});
const { distribution } = await import('../src/lib/creatorDistribution.ts');
const url = process.env.CREATOR_TEST_DB;
if (!url || process.env.VERCEL) throw Error('Isolated fixture database required');
const db = new pg.Pool({ connectionString: url, max: 4 });
const origin = 'https://mpdee-creative.co.uk',
  secret = randomUUID() + randomUUID();
const testId = randomUUID(),
  email = testId + '@example.com';
let otp = '',
  cookie = '',
  actor = '',
  owner = false,
  attempts = 0,
  rate = false;
let windowId = '1';
const second = randomUUID() + '@example.com';
let token = 'test-' + testId,
  scope = 'account:read assets:write posts:write',
  revoked = false,
  uploadLimit = false;
const mock: typeof fetch = async (target, init) => {
  const endpoint = String(target);
  if (revoked) return new Response('', { status: 401 });
  if (uploadLimit && endpoint.includes('uploads.buffer')) return new Response('', { status: 429 });
  if (rate) return new Response('', { status: 429 });
  if (endpoint === 'https://auth.buffer.com/token')
    return Response.json({ access_token: token, scope, expires_in: 3600 });
  assert.equal((init?.headers as Record<string, string>).Authorization, 'Bearer ' + token);
  if (endpoint === 'https://uploads.buffer.com/uploads')
    return Response.json({
      status: 'ready',
      type: 'video',
      size: 250,
      id: 'mockasset',
      video: { durationMs: 5000, width: 720, height: 1280 },
    });
  assert.equal(endpoint, 'https://api.buffer.com');
  const { query, variables } = JSON.parse(String(init?.body));
  if (query.includes('organizations'))
    return Response.json({
      data: {
        account: {
          organizations: [{ id: 'example', ownerEmail: owner ? 'admin@mpdee.co.uk' : email }],
        },
      },
    });
  if (query.includes('channels'))
    return Response.json({
      data: {
        channels: ['facebook', 'instagram', 'youtube', 'tiktok'].map((service) => ({
          service,
          id: service,
          name: service + ' tester',
          isLocked: false,
          isQueuePaused: false,
          isDisconnected: false,
        })),
      },
    });
  assert(variables.input.saveToDraft === true);
  assert.equal(variables.input.mode, 'addToQueue');
  attempts++;
  if (variables.input.channelId === 'instagram') throw Error('unknown response');
  return Response.json({ data: { createPost: { post: { id: 'sample', status: 'draft' } } } });
};
const deliver = distribution(db, secret, mock);
const handler = creatorService(
  db,
  origin,
  secret,
  async () => true,
  async (_, code) => {
    otp = code;
  },
  (r, a, s, limit) => deliver(r, a, s, (id, n, t) => limit(testId + windowId + id, n, t)),
);
const call = async (path: string, body?: string | Buffer, headers: Record<string, string> = {}) => {
  const r = await handler(
    new Request(origin + '/api/creator' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        origin,
        cookie,
        'x-real-ip': testId,
        'content-length': String(body?.length || 0),
        'content-type': 'application/json',
        'x-creator': actor,
        ...headers,
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : new Uint8Array(body),
    }),
  );
  if (r.headers.has('set-cookie'))
    cookie = r.headers
      .getSetCookie()
      .map((x) => x.split(';')[0])
      .join('; ');
  return r;
};
const auth = (body: object) => call('', JSON.stringify(body));
const social = (op: string) => call('/buffer', '', { 'x-action': op });
const begin = async () => {
  const link = new URL((await (await social('connect')).json()).url);
  assert.equal(link.hostname, 'auth.buffer.com');
  assert(!link.searchParams.get('scope')!.includes('offline_access'));
  assert.equal(link.searchParams.get('code_challenge_method'), 'S256');
  return '/buffer/callback?state=' + link.searchParams.get('state');
};
const end = async (p: string) => (await call(p)).headers.get('location');
try {
  assert.equal((await social('connect')).status, 401);
  await auth({ op: 'code', email });
  await auth({ op: 'verify', email, otp });
  actor = (await (await call('')).json()).actor;
  assert(actor);
  assert.equal(
    (await call('/buffer', '', { 'x-action': 'connect', 'x-creator': 'other' })).status,
    403,
  );
  assert.equal(await end((await begin()) + '&error=access_denied'), '/create?buffer=denied');
  owner = true;
  assert.equal(await end((await begin()) + '&code=example'), '/create?buffer=denied');
  owner = false;
  scope = 'account:read';
  assert.equal(await end((await begin()) + '&code=example'), '/create?buffer=scope');
  scope += ' assets:write posts:write';
  const p = (await begin()) + '&code=example';
  assert.equal(await end(p), '/create?buffer=connected');
  assert.equal(await end(p), '/create?buffer=denied');
  const sealed = (await db.query('select sealed from creator_link where owner_id=$1', [actor]))
    .rows[0].sealed;
  assert(!sealed.includes(token));
  const info = await (await social('status')).json();
  assert.equal(info.channels.length, 4);
  assert(!JSON.stringify(info).includes(token));
  const project = randomUUID();
  await db.query('insert into creator_project(id,owner_id,data) values($1,$2,$3)', [
    project,
    actor,
    {
      title: 'Test',
      notes: {
        Facebook: 'Facebook test',
        Instagram: 'IG test',
        YouTube: 'Video test',
        TikTok: 'Short test',
      },
    },
  ]);
  const payload = Buffer.alloc(250);
  payload.write('ftyp', 4);
  const draft = (targets: string[], id = project) =>
    call('/buffer', payload, {
      'x-action': 'draft',
      'content-type': 'video/mp4',
      'x-plan': JSON.stringify({
        targets,
        project: id,
        revision: 1,
        ai: false,
        ack: 'draft-only',
        digest: createHash('sha256').update(payload).digest('hex'),
      }),
    });
  assert.equal((await draft(['facebook'], randomUUID())).status, 409);
  const batch = ['facebook', 'youtube', 'tiktok', 'instagram'];
  assert.equal((await draft(batch)).status, 503);
  assert.equal(attempts, 4);
  const status = await (await social('status')).json();
  assert.equal(status.history.filter((x: { receipt: string }) => x.receipt === 'sample').length, 3);
  assert.equal((await draft(batch)).status, 409);
  assert.equal(attempts, 4);
  rate = true;
  assert.equal((await draft(['facebook'])).status, 429);
  rate = false;
  const first = { cookie, actor, token };
  windowId = '2';
  cookie = '';
  actor = '';
  token = 'other-' + randomUUID();
  await auth({ op: 'code', email: second });
  await auth({ op: 'verify', email: second, otp });
  actor = (await (await call('')).json()).actor;
  assert(actor && actor !== first.actor);
  assert.equal(await end((await begin()) + '&code=example'), '/create?buffer=connected');
  assert.deepEqual((await (await social('status')).json()).history, []);
  assert.equal((await draft(['facebook'])).status, 409);
  const other = randomUUID();
  await db.query(
    'insert into creator_project(id,owner_id,data) select $1,$2,data from creator_project where id=$3',
    [other, actor, project],
  );
  assert.equal((await draft(['unknown'], other)).status, 409);
  uploadLimit = true;
  assert.equal((await draft(['facebook'], other)).status, 429);
  assert.match((await (await social('status')).json()).history[0].result, /safe to retry/);
  uploadLimit = false;
  assert.equal((await draft(['facebook'], other)).status, 200);
  assert.equal(attempts, 5);
  assert.equal((await draft(['youtube'], other)).status, 429);
  windowId = '3';
  revoked = true;
  assert.equal((await draft(['youtube'], other)).status, 401);
  revoked = false;
  assert.equal((await (await social('status')).json()).connected, false);
  assert.equal(await end((await begin()) + '&code=test'), '/create?buffer=connected');
  await db.query("update creator_link set expires=now()-interval '1 minute' where owner_id=$1", [
    actor,
  ]);
  assert.equal((await draft(['facebook'], other)).status, 401);
  await auth({ op: 'delete', actor });
  ({ cookie, actor, token } = first);
  assert.equal(attempts, 5);
  await social('disconnect');
  assert.equal((await (await social('status')).json()).history.length, 4);
  assert.equal((await (await social('status')).json()).connected, false);
  await auth({ op: 'delete', actor });
  assert.equal(
    (await db.query('select * from creator_delivery where owner_id=$1', [actor])).rowCount,
    0,
  );
  console.log(
    'PASS two isolated creators, revoked, expired, reduced scope, 429 safe retry, disconnected history, anonymous, mismatched actor, denial, owner exclusion, PKCE, replay, sealed token, four mock drafts, inaccessible project, uncertain delivery, duplicate prevention, rate limit, disconnect, deletion',
  );
} finally {
  await db.query('delete from creator_user where email in ($1,$2)', [email, second]);
  await db.end();
}
