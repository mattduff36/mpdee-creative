/** @jest-environment node */
import { test, expect } from '@jest/globals';
import {
  rank,
  distinct,
  compare,
  suggestions,
  social,
  type Reading,
  type Receipt,
} from './openingEvidence';

const rows = (values: (number | null)[]) =>
  values.map(
    (n, i): Reading => ({
      id: String(i),
      revision: String(i).repeat(64),
      channel: 'YouTube',
      state: 'Recorded',
      posted: 10,
      hours: 24,
      observed: 86400010,
      due: '1970-01-02',
      values: [n, null, null, 65, null, 0],
    }),
  );
const ranked = (data: Reading[]) => rank(data, 'YouTube', 24, 'Views');
test('excludes the candidate from its own channel median and preserves a real zero', () => {
  expect(ranked(rows([120, 110, 130, 420]))[0]).toMatchObject({
    n: 3,
    median: 120,
    value: 420,
    lift: 3.5,
  });
  expect(ranked(rows([0, 0, 0, 5])).find((r) => r.value === 5)).toMatchObject({
    lift: null,
    median: 0,
  });
  expect(ranked(rows([0, 2, null]))).toHaveLength(2);
  expect(ranked(rows([0, 1, 2]))[0].median).toBeNull();
});
test('no pooling platforms, ages, stale observations or duplicate revisions', () => {
  const data = rows([15, 55, 180, 0, 42, 8]);
  data[1].channel = 'TikTok';
  data[2].hours = 48;
  data[3].state = 'Stale';
  data[5].revision = data[4].revision;
  expect(ranked(data).map((x) => x.value)).toEqual([15]);
});
test('suppresses sparse rates and distinguishes unknown from zero', () => {
  const data = rows([99, 100, 123]);
  data[2].values[5] = null;
  expect(rank(data, 'YouTube', 24, 'Clicks per 100 views').map((r) => r.value)).toEqual([0]);
  expect(rank(data, 'YouTube', 24, 'Completion (%)').map((r) => r.value)).toEqual([65, 65]);
});
test('distinct hooks, same script in social drafts, cautious matched comparison', () => {
  const master = {
    v: 1,
    topic: 'Bird watching',
    detail: 'Look at the wings.',
    closing: 'Which bird?',
    network: 'YouTube',
    goal: 'Views',
    image: null,
  } as const;
  const data = rows([150, 220]);
  const records = data.map(
    (r, i): Receipt => ({
      master,
      parent: 'p',
      slot: i ? 'B' : 'A',
      opening: i ? 'Look closely.' : 'What flies?',
      variant: String(i),
      revision: r.revision,
      check: '',
    }),
  );
  expect(distinct(suggestions(master.topic)!.hooks)).toBe(true);
  expect(distinct(['Yes', '  Yes '])).toBe(false);
  expect(distinct(['1', '2', '3', '4', '5', '6'])).toBe(false);
  expect(social(master, 'What flies?').LinkedIn).toContain(master.detail);
  expect(compare(records, data, 24)).toMatch(/A 150.00 · B 220.00.*No reliable winner/);
  expect(compare(records, data, 72)).toMatch(/Match a single post/);
  expect(compare(records, [...data, data[1]], 24)).toMatch(/Match a single post/);
});
