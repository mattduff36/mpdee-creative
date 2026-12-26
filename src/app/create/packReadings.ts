import { manualLog } from './packRevision';
import { checkpoints } from './checkpoints';

const patterns = new Map([
  [
    'YouTube',
    /^https:\/\/(?:(?:www\.)?youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})\/?$/,
  ],
  ['TikTok', /^https:\/\/(?:www\.)?tiktok\.com\/@[\w.]+\/video\/(\d{5,24})\/?$/],
  ['Instagram', /^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|reels)\/([\w-]+)\/?$/],
  [
    'Facebook',
    /^https:\/\/(?:www\.)?facebook\.com\/(?:reel\/|[\w.-]+\/(?:videos|posts)\/)([\w-]+)\/?$/,
  ],
]);
const header = manualLog('a'.repeat(64), []).trim();
export const metricNames = [
  'Views',
  'Reach',
  'Average watch (s)',
  'Completion (%)',
  'Interactions',
  'Clicks',
];
type Row = {
  revision: string;
  channel: string;
  id: string;
  posted: number;
  hours: number;
  observed: number | null;
  values: (number | null)[];
  state: string;
  due: string;
};
function utc(value: string) {
  const normalized = value.replace(' ', 'T').replace(/Z$/, '');
  const date = normalized.length === 16 ? normalized + ':00' : normalized;
  const t = Date.parse(date + 'Z');
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(date) &&
    Number.isFinite(t) &&
    new Date(t).toISOString() === date + '.000Z'
    ? t
    : NaN;
}
export function review(files: string[], now: number): Row[] {
  if (!files.length || files.length > 4 || !Number.isFinite(now))
    throw Error('Choose one to four pack sheets.');
  const rows: Row[] = [];
  const seen = new Map<string, Row>();
  const posts = new Map<string, string>();
  for (const [index, file] of files.entries()) {
    if (file.length > 65536) throw Error('Use a sheet smaller than 64 KiB.');
    const lines = file
      .replace(/^\uFEFF/, '')
      .trimEnd()
      .split(/\r?\n/);
    const split = (s: string) => s.split(',').map((v) => v.trim().replace(/^"([^"]*)"$/, '$1'));
    if (split(lines[0]).join(',') !== header || lines.length > 13)
      throw Error(
        'Choose Post checks.csv from a Studio pack, with its original headings and up to 12 rows.',
      );
    const versions = new Set<string>();
    for (const [i, line] of lines.slice(1).entries()) {
      const fail = (why: string): never => {
        throw Error('Sheet ' + (index + 1) + ', row ' + (i + 2) + '. ' + why);
      };
      const [revision, channel, id, url, start, hour, end, source, ...fields] = split(line);
      versions.add(revision);
      if (
        fields.length !== 6 ||
        !/^[a-f0-9]{64}$/.test(revision) ||
        versions.size !== 1 ||
        !patterns.has(channel) ||
        !['24', '48', '72'].includes(hour) ||
        source !== 'manual'
      )
        fail('Keep the original version, platform, hours and manual source.');
      if (![id, url, start, end, ...fields].some(Boolean)) continue;
      const native =
        patterns.get(channel)?.exec(url)?.[1] ||
        (channel === 'Facebook' &&
          /^https:\/\/(?:www\.)?facebook\.com\/(\d+_\d+)\/?$/.exec(url)?.[1]);
      if (!id || id !== native || id.length > 128)
        fail('Match the post ID to its public link. Remove tracking parameters.');
      const posted = utc(start),
        hours = Number(hour);
      if (!Number.isFinite(posted) || posted > now)
        fail('Enter the actual publication time in UTC.');
      const check = checkpoints(
        new Date(posted).toISOString().slice(0, 10),
        new Date(posted).toISOString().slice(11, 16),
        now - (posted % 60000),
      ).find((c) => c.hours === hours);
      const due = posted + hours * 3600000;
      const observed = end ? utc(end) : null;
      if (observed !== null && (!Number.isFinite(observed) || observed > now || observed < posted))
        fail('Check the observation time. It must follow publication and cannot be in the future.');
      if (fields.some(Boolean) && !end) fail('Add the time you actually read the figures.');
      const values = fields.map((v, j) => {
        if (!v) return null;
        if (
          !(j === 2 || j === 3 ? /^\d{1,9}(\.\d{1,3})?$/ : /^\d{1,12}$/).test(v) ||
          (j === 3 && Number(v) > 100)
        )
          fail('Check ' + metricNames[j] + '. Use numbers only, or leave unknown values empty.');
        return Number(v);
      });
      const state =
        observed === null
          ? (check?.state ?? 'No reading')
          : Math.abs(observed - due) > 900000
            ? 'Outside window'
            : now - observed > 30 * 86400000
              ? 'Stale'
              : values.every((v) => v === null)
                ? 'Missing'
                : 'Recorded';
      const row = {
        revision,
        channel,
        id,
        posted,
        hours,
        observed,
        values,
        state,
        due: new Date(due).toISOString(),
      };
      const post = channel + ':' + id,
        identity = revision + ':' + posted,
        key = post + ':' + hours;
      if (posts.has(post) && posts.get(post) !== identity)
        fail('The same post has conflicting versions or publication times.');
      posts.set(post, identity);
      const prior = seen.get(key);
      if (prior) {
        if (JSON.stringify(prior) !== JSON.stringify(row))
          fail('Two readings disagree. Use the latest corrected sheet only.');
        continue;
      }
      rows.push(row);
      seen.set(key, row);
    }
  }
  if (!rows.length)
    throw Error('Add a post ID, native link and UTC publication time on at least one row first.');
  return rows;
}
export function experiment(rows: Row[]) {
  if (new Set(rows.map((r) => r.channel + '-' + r.hours)).size > 1)
    return 'Insufficient evidence. Match platform and post age first.';
  const valid = rows.filter((r) => r.state === 'Recorded');
  if (!valid.length)
    return 'Insufficient evidence. Take a fresh reading within 15 minutes of the target time.';
  const distribution = valid.map((r) => r.values[1] ?? r.values[0]).filter((v) => v !== null);
  if (!distribution.length) return 'Record reach or views first. A blank is unknown.';
  if (distribution.includes(0))
    return 'Check the zero reading and public visibility in the platform before changing the video. Do not repost automatically.';
  for (const metric of [1, 0]) {
    const eligible = valid.filter((r) => (r.values[metric] ?? 0) >= 100);
    for (const a of eligible) {
      const b = eligible.find((r) => r.revision !== a.revision && r.id !== a.id);
      if (!b) continue;
      if (a.values[3] === null || b.values[3] === null)
        return 'Exposure is recorded. Capture completion for both versions before judging the opening.';
      return 'Exploratory only. Try changing just the opening shot. Keep length, subject and audience similar and compare completion at this same age. Differences in audience or posting time can explain the result.';
    }
  }
  return 'Insufficient evidence. Compare two different versions with at least 100 reported views each or 100 reach each at the same age on this platform. This is a screening threshold, not proof.';
}
