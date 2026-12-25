import { expect, test } from '@jest/globals';
import type { Entry } from './Journal';
import { performanceFor } from './journalPerformance';

const row = (id: number, fields: Partial<Entry> = {}): Entry => ({
  network: 'Instagram',
  status: 'Published',
  date: '2026-12-01',
  url: `https://www.instagram.com/reel/post${id}/`,
  observed: '2026-12-04',
  currency: 'GBP',
  reference: '',
  confirmed: false,
  paidOn: '',
  views: null,
  reach: null,
  engagement: null,
  clicks: null,
  settled: null,
  refunds: null,
  costs: null,
  ...fields,
});
const learn = (...rows: Entry[]) => performanceFor(rows, 'Instagram', '2026-12-25');

test('ignores plans, other destinations and undated metrics; missing is not measured zero', () => {
  expect(learn(
    row(1),
    row(2, { status: 'Planned', reach: 500 }),
    row(3, { network: 'TikTok', views: 500 }),
    row(4, { observed: '', reach: 500 }),
    row(5, { observed: '2026-12-26', reach: 500 }),
  )).toMatchObject({ published: 3, state: 'no-data' });
  expect(learn(row(1, { clicks: 0 }))).toMatchObject({ state: 'no-distribution' });
  expect(learn(row(1, { reach: 0 }))).toMatchObject({ state: 'zero-distribution' });
});

test('positive but thin, mismatched-age, or mixed-denominator observations are insufficient', () => {
  expect(learn(row(1, { reach: 100 }), row(2, { reach: 99 })).state).toBe('insufficient');
  expect(learn(row(1, { reach: 100 }), row(2, { reach: 100, observed: '2026-12-05' })).state)
    .toBe('insufficient');
  expect(learn(row(1, { reach: 100, clicks: 3 }), row(2, { views: 100, clicks: 3 })).state)
    .toBe('insufficient');
  expect(learn(
    row(1, { date: '2026-11-21', observed: '2026-11-24', reach: 200 }),
    row(2, { date: '2026-11-21', observed: '2026-11-24', reach: 200 }),
  )).toMatchObject({ state: 'old', latest: '2026-11-24' });
});

test('sufficient evidence uses measured zeros, omits unknown outcomes, and falls back to distribution', () => {
  const first = row(1, { reach: 100, clicks: 0 });
  const second = row(2, { reach: 150, clicks: 5 });
  expect(learn(first, second, row(3, { reach: 120 }))).toMatchObject({
    state: 'ready',
    baseline: { metric: 'clicks', distribution: 'reach', age: 3, posts: 2, total: 5, exposures: 250 },
    coverage: expect.arrayContaining([{ metric: 'clicks', recorded: 2, zeros: 1 }]),
  });
  expect(learn(first, row(2, { reach: 150 })).baseline)
    .toMatchObject({ metric: 'reach', distribution: 'reach', posts: 2, total: 250 });
  expect(learn(first, row(2, { reach: 150, clicks: 0 })).baseline)
    .toMatchObject({ metric: 'clicks', posts: 2, total: 0, exposures: 250 });
});

test('receipt currency, refunds, and references do not contribute to performance', () => {
  const first = row(1, { views: 100, engagement: 3 });
  const second = row(2, { views: 120, engagement: 4 });
  const receipt = { confirmed: true, reference: 'line-1', paidOn: '2026-12-10', settled: 500, costs: 100 };
  expect(learn(
    { ...first, ...receipt, currency: 'GBP', refunds: 0 },
    { ...second, ...receipt, currency: 'EUR', refunds: 600 },
  )).toEqual(learn(first, second));
});

test('repeated native post aliases are excluded rather than boosting distribution', () => {
  const first = row(1, { reach: 100 });
  const duplicate = { ...first, url: 'https://instagram.com/reels/post1', reach: 400 };
  const second = row(2, { reach: 120 });
  expect(learn(first, duplicate, second)).toMatchObject({
    state: 'insufficient',
    duplicates: 2,
    coverage: expect.arrayContaining([{ metric: 'reach', recorded: 1, zeros: 0 }]),
  });
});
