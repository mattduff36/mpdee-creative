import { test, expect } from '@jest/globals';
import { manualLog } from './packRevision';
import { review, experiment } from './packReadings';
const now = Date.parse('2026-12-23T13:00Z');
const template = manualLog('a'.repeat(64), ['YouTube', 'Instagram', 'Facebook', 'TikTok']);
const header = template.split('\r\n')[0];
const make = (patch: Partial<Record<number, string>> = {}) =>
  header +
  '\r\n' +
  Object.values({
    ...[
      'a'.repeat(64),
      'YouTube',
      'abc12345678',
      'https://youtu.be/abc12345678',
      '2026-12-20 12:00',
      '24',
      '2026-12-21 12:00',
      'manual',
      '120',
      '',
      '12.5',
      '65',
      '5',
      '0',
    ],
    ...patch,
  }).join(',');
const pair = { 0: 'b'.repeat(64), 2: 'def12345678', 3: 'https://youtu.be/def12345678' };
test('untouched sheets need evidence and quoted cells are accepted', () => {
  expect(() => review([template], now)).toThrow(/post ID/);
  expect(review([make({ 8: '"0"' })], now)[0].values).toEqual([0, null, 12.5, 65, 5, 0]);
  expect(experiment(review([make({ 8: '0' })], now))).toMatch(/visibility/);
  expect(experiment(review([make({ 8: '' })], now))).toMatch(/blank/);
});
test('manual windows, missing, old, exact boundary and unmatched ages', () => {
  const sheet = make({ 6: '', 8: '', 10: '', 11: '', 12: '', 13: '' });
  expect(review([sheet], now)[0].state).toBe('Window passed');
  expect(review([sheet], now - 49 * 3600000)[0].state).toBe('Check now');
  expect(review([make()], now + 31 * 86400000)[0].state).toBe('Stale');
  expect(review([make({ 6: '2026-12-21T12:15Z' })], now)[0].state).toBe('Recorded');
  expect(review([make({ 6: '2026-12-21T12:15:01Z' })], now)[0].state).toBe('Outside window');
  expect(
    experiment(review([make(), make({ ...pair, 5: '48', 6: '2026-12-22 12:00' })], now)),
  ).toMatch(/Match platform/);
});
test('comparable versions, aliases, no double counting', () => {
  expect(
    review([make(), make({ 3: 'https://www.youtube.com/shorts/abc12345678' })], now),
  ).toHaveLength(1);
  expect(experiment(review([make(), make(pair)], now))).toMatch(/Exploratory/);
  expect(experiment(review([make(), make({ ...pair, 11: '' })], now))).toMatch(
    /Capture completion/,
  );
  expect(experiment(review([make(), make({ ...pair, 8: '99' })], now))).toMatch(/Insufficient/);
  for (const patch of [{ 8: '333' }, { 0: pair[0] }, { 4: '2026-12-20 12:01' }])
    expect(() => review([make(), make(patch)], now)).toThrow();
});
test('all destinations including exact long IDs', () => {
  for (const [name, id, path] of [
    ['TikTok', '12345678901234567890', 'tiktok.com/@sample/video/'],
    ['Facebook', '12345', 'facebook.com/reel/'],
    ['Instagram', 'ABC', 'instagram.com/reel/'],
  ]) {
    expect(review([make({ 1: name, 2: id, 3: 'https://www.' + path + id + '/' })], now)[0].id).toBe(
      id,
    );
  }
});
test('malformed input refused', () => {
  for (const patch of [
    { 6: '' },
    { 4: '2026-02-30 12:00' },
    { 6: '2027-01-01 12:00' },
    { 2: 'different' },
    { 3: 'https://example.org' },
    { 7: 'provider' },
    { 8: '=5+5' },
    { 11: '101' },
    { 9: '1.5' },
    { 13: '-1' },
  ])
    expect(() => review([make(patch)], now)).toThrow();
  expect(() => review([make().repeat(600)], now)).toThrow();
  expect(() => review(Array(5).fill(make()), now)).toThrow();
});
