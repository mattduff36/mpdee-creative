// Offline contract exercise only. No transport, secrets or production imports.
import assert from 'node:assert/strict';
function simulate(owner, account, channel, due, intent) {
  let state = 'planned',
    receipt = null,
    writes = 0;
  function step(actor, op, result = {}) {
    if (
      actor.intent !== intent ||
      actor.owner !== owner ||
      actor.account !== account ||
      actor.channel !== channel
    )
      return 'denied';
    if (!actor.active) return 'revoked';
    if (op === 'schedule' && state === 'planned' && actor.confirmed === true) {
      state = 'unknown';
      writes++;
    } else if (op === 'cancel' && state === 'scheduled') {
      state = 'cancel-unknown';
      writes++;
    } else if (op !== 'read') return state;
    if (
      result.channel !== channel ||
      !result.id ||
      result.due !== due ||
      result.account !== account ||
      result.correlation !== actor.intent
    )
      return state;
    if (state === 'unknown' && result.status === 'scheduled') {
      receipt = result.id;
      state = 'scheduled';
    }
    if (state === 'cancel-unknown' && receipt === result.id && result.status === 'cancelled')
      state = 'cancelled';
    return state;
  }
  return { step, writes: () => writes };
}
const a = {
  owner: 'a',
  account: 'test',
  channel: 'fb',
  active: true,
  confirmed: true,
  intent: 'p1',
};
const ok = {
  channel: 'fb',
  account: 'test',
  due: 42,
  id: 'receipt',
  correlation: 'p1',
  status: 'scheduled',
};
const job = () => simulate('a', 'test', 'fb', 42, 'p1');
const s = job();
for (const mismatch of [{ owner: 'b' }, { account: 'other' }, { channel: 'ig' }])
  assert.equal(s.step({ ...a, ...mismatch }, 'schedule', ok), 'denied');
assert.equal(s.step({ ...a, active: false }, 'schedule', ok), 'revoked');
assert.equal(s.step({ ...a, confirmed: false }, 'schedule', ok), 'planned');
assert.equal(s.writes(), 0);
assert.equal(s.step(a, 'schedule', ok), 'scheduled');
assert.equal(s.step(a, 'schedule', ok), 'scheduled');
assert.equal(s.writes(), 1);
assert.equal(s.step({ ...a, active: false }, 'cancel'), 'revoked');
assert.equal(s.step(a, 'cancel'), 'cancel-unknown');
const cancelled = { ...ok, status: 'cancelled' };
assert.equal(s.step(a, 'cancel', cancelled), 'cancel-unknown');
assert.equal(s.step(a, 'read', { ...cancelled, id: 'wrong' }), 'cancel-unknown');
assert.equal(s.step(a, 'read', cancelled), 'cancelled');
assert.equal(s.step(a, 'schedule', ok), 'cancelled');
assert.equal(s.writes(), 2);
for (const bad of [
  { error: 429 },
  { timeout: true },
  { ...ok, status: 'draft' },
  { ...ok, channel: 'ig' },
  { ...ok, due: 44 },
  { ...ok, id: null },
  { ...ok, correlation: 'other' },
]) {
  const u = job();
  assert.equal(u.step(a, 'schedule', bad), 'unknown');
  assert.equal(u.step(a, 'schedule', ok), 'unknown');
  assert.equal(u.step({ ...a, owner: 'b' }, 'read', ok), 'denied');
  assert.equal(u.step(a, 'read', ok), 'scheduled');
  assert.equal(u.writes(), 1);
}
console.log(
  'PASS offline only: receipt matching, ambiguity, 429, consent, revocation, cancellation, tenant isolation, no blind retries',
);
