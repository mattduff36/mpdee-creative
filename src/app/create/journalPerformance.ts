import type { Entry } from './Journal';
import type { Network } from './local';

export const counters = {
  views: 'Views',
  reach: 'Reach',
  engagement: 'Interactions',
  clicks: 'Link clicks',
};
type Metric = keyof typeof counters;
type Distribution = 'reach' | 'views';
type EvidenceState =
  | 'ready'
  | 'no-data'
  | 'old'
  | 'no-distribution'
  | 'zero-distribution'
  | 'insufficient';
const metrics: Metric[] = ['views', 'reach', 'engagement', 'clicks'];
export const recentDays = 30;
export const distributionFloor = 100;
const dayMs = 86_400_000;

// Saved rows already have native URLs validated by the journal action. Collapse
// the native URL aliases here as a guard against double-counting repeated rows.
function postKey({ network, url }: Entry) {
  const address = url.replace(/^https:\/\/(?:www\.)?/, '').replace(/\/$/, '');
  const id =
    network === 'YouTube'
      ? address.match(/^(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})$/)?.[1]
      : address.split('/').pop();
  return id || address;
}

function utcDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value ? +date / dayMs : NaN;
}

type Snapshot = { row: Entry; age: number; daysAgo: number };
type Baseline = {
  metric: Metric;
  distribution: Distribution;
  age: number;
  posts: number;
  total: number;
  exposures: number;
};
function comparable(snapshots: Snapshot[], metric: Metric, distribution: Distribution) {
  const byAge = new Map<number, { baseline: Baseline; substantial: number }>();
  for (const { row, age } of snapshots) {
    const value = row[metric];
    const exposure = row[distribution];
    if (value === null || exposure === null || (metric !== distribution && exposure === 0))
      continue;
    const group = byAge.get(age) ?? {
      baseline: { metric, distribution, age, posts: 0, total: 0, exposures: 0 },
      substantial: 0,
    };
    group.baseline.posts++;
    group.baseline.total += value;
    group.baseline.exposures += exposure;
    if (exposure >= distributionFloor) group.substantial++;
    byAge.set(age, group);
  }
  return [...byAge.values()]
    .filter(({ substantial }) => substantial >= 2)
    .map(({ baseline }) => baseline)
    .sort((a, b) => b.posts - a.posts || b.age - a.age)[0];
}

export function performanceFor(rows: readonly Entry[], network: Network, today: string) {
  const published = rows.filter((row) => row.network === network && row.status === 'Published');
  const currentDay = utcDay(today);
  const counts = new Map<string, number>();
  for (const row of published) {
    const key = postKey(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let duplicates = 0;
  const snapshots: Snapshot[] = [];
  for (const row of published) {
    if ((counts.get(postKey(row)) ?? 0) > 1) {
      duplicates++;
      continue;
    }
    const observed = utcDay(row.observed);
    const age = observed - utcDay(row.date);
    const daysAgo = currentDay - observed;
    if (age >= 0 && daysAgo >= 0 && metrics.some((metric) => row[metric] !== null))
      snapshots.push({ row, age, daysAgo });
  }
  const coverage = metrics.map((metric) => ({
    metric,
    recorded: snapshots.filter(({ row }) => row[metric] !== null).length,
    zeros: snapshots.filter(({ row }) => row[metric] === 0).length,
  }));
  const latest = snapshots.reduce(
    (date, { row }) => (row.observed > date ? row.observed : date),
    '',
  );
  const recent = snapshots.filter(({ daysAgo }) => daysAgo <= recentDays);
  // Prefer downstream outcomes, without mixing reach and views as denominators.
  let baseline: Baseline | undefined;
  for (const metric of ['clicks', 'engagement', 'reach', 'views'] as const) {
    for (const distribution of ['reach', 'views'] as const) {
      if ((metric === 'reach' || metric === 'views') && metric !== distribution) continue;
      baseline = comparable(recent, metric, distribution);
      if (baseline) break;
    }
    if (baseline) break;
  }
  const recentDistribution = recent.flatMap(({ row }) => [row.reach, row.views]);
  const state: EvidenceState = baseline
    ? 'ready'
    : !latest
      ? 'no-data'
      : !recent.length
        ? 'old'
        : recentDistribution.every((n) => n === null)
          ? 'no-distribution'
          : recentDistribution.every((n) => n === null || n === 0)
            ? 'zero-distribution'
            : 'insufficient';
  return { published: published.length, duplicates, coverage, latest, state, baseline };
}
