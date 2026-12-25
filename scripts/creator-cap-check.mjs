import assert from 'node:assert/strict';
import pg from 'pg';
import { creatorService, takePilotSeat } from '../src/lib/creator.ts';
import { randomUUID } from 'node:crypto';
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
const handler = (enrol) =>
  creatorService(db, origin, randomUUID() + randomUUID(), never, never, never, {
    enrol,
    transfers: false,
  });
const closed = handler(false),
  open = handler(true);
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
  const race = await Promise.all(Array.from({ length: 40 }, () => takePilotSeat(db)));
  assert.equal(race.filter(Boolean).length, 24);
  assert.equal(await takePilotSeat(db), false);
  assert.equal((await (await req(open)).json()).enrol, false);
  await db.query("delete from creator_user where id='existing'");
  await db.query('delete from creator_budget where expires<now()');
  assert.equal(await takePilotSeat(db), false);
  console.log(
    'PASS 1 existing + 24 seats from 40 concurrent attempts, 26 refused, delete/cleanup no reset, closed signup burst, email and external actions blocked',
  );
} finally {
  await db.end();
}
