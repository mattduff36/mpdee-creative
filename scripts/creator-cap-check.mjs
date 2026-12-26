import assert from 'node:assert/strict';
import pg from 'pg';
import { creatorService, pilotPolicy, takePilotSeat } from '../src/lib/creator.ts';
import { createHash, randomUUID } from 'node:crypto';
const url = process.env.CREATOR_TEST_DB;
if (
  !url ||
  new URL(url).hostname !== '127.0.0.1' ||
  new URL(url).pathname !== '/pilot_fixture' ||
  process.env.VERCEL
)
  throw Error('Local disposable pilot_fixture required');
const db = new pg.Pool({ connectionString: url, max: 6 });
const origin = 'https://fixture.invalid';
const never = async () => {
  throw Error('unexpected provider call');
};
const handler = (mode, hashes) =>
  creatorService(db, origin, randomUUID() + randomUUID(), never, never, never, {
    ...pilotPolicy(mode, hashes),
    transfers: false,
  });
const closed = handler(),
  open = handler('open-25');
function req(h, data, action) {
  const body = data && JSON.stringify(data);
  return h(
    new Request(origin + '/api/creator' + (action ? '/buffer' : ''), {
      method: body ? 'POST' : 'GET',
      body,
      headers: {
        origin,
        'content-type': 'application/json',
        'content-length': String(body?.length || 0),
        'x-action': action || '',
      },
    }),
  );
}
try {
  assert.equal((await db.query('select count(*) from creator_user')).rows[0].count, '0');
  const before = await db.query('select count(*) from creator_budget');
  for (let i = 0; i < 60; i++) assert.equal((await req(closed, { op: 'register' })).status, 503);
  for (const action of ['connect', 'draft'])
    assert.equal((await req(closed, {}, action)).status, 503);
  assert.equal((await req(closed, { op: 'code', email: 'demo@example.com' })).status, 503);
  assert.equal((await req(closed)).status, 200);
  assert.equal((await (await req(closed)).json()).enrol, false);
  assert.equal(
    (await db.query('select count(*) from creator_budget')).rows[0].count,
    before.rows[0].count,
  );
  assert.equal((await (await req(open)).json()).enrol, true);
  await db.query(
    'insert into creator_user(id,name,email,"emailVerified","createdAt","updatedAt") values(\'existing\',\'Example\',\'existing@creator.invalid\',false,now(),now())',
  );
  for (const mode of [undefined, 'open', 'open-05', 'OPEN-25', 'open-10 ', 'open-26']) {
    assert.equal(pilotPolicy(mode).enrol, false);
    assert.equal((await req(handler(mode), { op: 'register' })).status, 503);
  }
  const digest = (v) => createHash('sha256').update(v).digest('hex');
  const tokens = Array.from({ length: 10 }, () => randomUUID());
  const ids = tokens.map(digest);
  for (const hashes of [
    undefined,
    '',
    tokens[0],
    ids.slice(0, 6).join(','),
    [ids[0], ids[0]].join(','),
  ])
    assert.equal(pilotPolicy('invite-5', hashes).enrol, false);
  const one = handler('invite-5', ids[0]);
  assert.equal((await (await req(one)).json()).invitation, true);
  for (const invitation of [undefined, 'wrong', tokens[1]])
    assert.equal((await req(one, { op: 'register', invitation })).status, 403);
  const replay = await Promise.all(Array.from({ length: 20 }, () => takePilotSeat(db, 5, ids[0])));
  assert.equal(replay.filter(Boolean).length, 1);
  assert.equal((await (await req(one)).json()).enrol, false);
  assert.equal((await req(one, { op: 'register', invitation: tokens[0] })).status, 503);
  console.log(
    'PASS one invitation admitted once from 20 simultaneous requests, replay and invalid codes blocked',
  );
  let used = 2;
  for (const limit of [5, 10, 25]) {
    const mode = (limit === 25 ? 'open-' : 'invite-') + limit;
    const hashes = ids.slice(0, limit).join(',');
    const stage = handler(mode, hashes);
    assert.equal(pilotPolicy(mode, hashes).limit, limit);
    assert.equal((await (await req(stage)).json()).enrol, true);
    const race = await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        takePilotSeat(db, limit, limit === 25 ? undefined : ids[(i + 1) % limit]),
      ),
    );
    assert.equal(race.filter(Boolean).length, limit - used);
    assert.equal(await takePilotSeat(db, limit), false);
    assert.equal((await (await req(stage)).json()).enrol, false);
    assert.equal((await req(stage, { op: 'register', invitation: tokens[1] })).status, 503);
    assert.equal(await takePilotSeat(db, 5, ids[9]), false);
    if (limit === 5)
      assert.equal(
        (await db.query('select 1 from creator_budget where key=$1', ['invite:' + ids[9]]))
          .rowCount,
        0,
      );
    assert.equal((await (await req(closed)).json()).enrol, false);
    console.log('PASS stage', limit, 'admitted', limit - used, 'of 40, stale registration blocked');
    used = limit;
  }
  await db.query("delete from creator_user where id='existing'");
  await db.query('delete from creator_budget where expires<now()');
  assert.equal(await takePilotSeat(db), false);
  console.log(
    'PASS 1 existing + 24 seats across 3 stages, 26 refused, delete/cleanup no reset, closed signup burst, email and external actions blocked',
  );
} finally {
  await db.end();
}
