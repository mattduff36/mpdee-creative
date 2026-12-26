import { z } from 'zod';
import { distributionFloor } from './journalPerformance';
import { makeGuidance } from './guidedBrief';
import { destinations, initial, type Project } from './local';
import { fingerprint } from './packRevision';
import type { review } from './packReadings';

export const goals = ['Views', 'Completion (%)', 'Clicks per 100 views'] as const;
export type Goal = (typeof goals)[number];
export type Reading = ReturnType<typeof review>[number];
export const letters = ['A', 'B', 'C', 'D', 'E'];
const same = (a: string, b: string) =>
  a.trim().toLowerCase().replace(/\s+/g, ' ') === b.trim().toLowerCase().replace(/\s+/g, ' ');
const simple = z
  .string()
  .trim()
  .min(1)
  .max(54)
  .refine((v) => !Array.from(v).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127));
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const master = z
  .object({
    v: z.literal(1),
    topic: simple.max(24),
    detail: simple,
    closing: simple,
    network: z.enum(destinations),
    goal: z.enum(goals),
    image: digest.nullable(),
  })
  .strict();
const record = z
  .object({
    slot: z.enum(['A', 'B', 'C', 'D', 'E']),
    master,
    parent: digest,
    opening: simple,
    variant: digest,
    revision: digest,
    check: digest,
  })
  .strict();
export type Master = z.infer<typeof master>;
export type Receipt = z.infer<typeof record>;
const hash = (parts: unknown) => fingerprint(new TextEncoder().encode(JSON.stringify(parts)));

export async function receipt(
  input: Master,
  hook: string,
  revision: string,
  slot: string,
): Promise<Receipt> {
  const m = master.parse(input);
  const opening = simple.parse(hook);
  const parent = await hash(m);
  const variant = await hash([parent, opening]);
  return record.parse({
    slot,
    master: m,
    parent,
    opening,
    variant,
    revision,
    check: await hash([slot, variant, revision]),
  });
}
export async function reopen(files: File[]) {
  if (
    !files.length ||
    files.length > 5 ||
    files.some((f) => f.size > 4096 || !f.name.endsWith('.json'))
  )
    throw Error('Choose one to five original experiment JSON files up to 4 KiB each.');
  const all = await Promise.all(
    files.map(async (f) => {
      const item = record.parse(JSON.parse(await f.text()));
      const verified = await receipt(item.master, item.opening, item.revision, item.slot);
      if (
        verified.check !== item.check ||
        verified.variant !== item.variant ||
        verified.parent !== item.parent
      )
        throw Error('Changed record');
      return verified;
    }),
  );
  if (
    new Set(all.map((a) => a.slot)).size !== all.length ||
    new Set(all.map((a) => a.variant)).size !== all.length ||
    new Set(all.map((a) => a.revision)).size !== all.length ||
    all.some((a) => a.parent !== all[0].parent)
  )
    throw Error('Mixed masters or duplicate exports');
  return all.sort((a, b) => a.slot.localeCompare(b.slot));
}
export function suggestions(input: string) {
  const topic = input.trim().replace(/[.?!]+$/, '');
  const guide = makeGuidance({
    topic,
    audience: '',
    detail: '',
    time: 'short',
    production: 'text',
    objective: 'teach',
  });
  if (!guide) return null;
  const q = guide.directions[0].hook;
  return {
    hooks: [
      q.length <= 54 ? q : topic + ' — where to begin?',
      'Look closely at ' + topic + '.',
      'What would you change about ' + topic + '?',
    ],
    reasons: [
      'Ask a question the next scene answers.',
      'Direct attention to the evidence.',
      'Ask the viewer to make a choice.',
    ],
    closing: guide.directions[2].hook,
    shot: guide.directions[0].rationale,
  };
}
export function version(m: Master, opening: string): Project {
  return {
    ...initial(),
    style: 'Dispatch',
    idea: m.topic,
    title: m.topic,
    fit: 'Fill',
    network: m.network,
    words: [opening, m.detail, m.closing],
  };
}
export function social(m: Master, opening: string) {
  const words = [opening, m.detail, m.closing];
  return { X: words.join(' '), LinkedIn: [m.topic, ...words].join('\n\n') };
}
function metric(row: Reading, goal: Goal) {
  const v = row.values[0],
    clicks = row.values[5];
  if (row.state !== 'Recorded' || v === null) return null;
  if (goal === 'Views') return v;
  if (v < distributionFloor) return null;
  return goal === 'Completion (%)' ? row.values[3] : clicks === null ? null : (clicks * 100) / v;
}
export function rank(rows: Reading[], network: string, hours: number, goal: Goal) {
  const group = rows.filter((r) => r.channel === network && r.hours === hours);
  const used = group.flatMap((r) => {
    const value = metric(r, goal);
    if (
      value === null ||
      group.some((t) => t !== r && (t.revision === r.revision || t.id === r.id))
    )
      return [];
    return [{ row: r, value }];
  });
  return used
    .map((c) => {
      const peers = used
        .filter((x) => x !== c)
        .map((x) => x.value)
        .sort((a, b) => a - b);
      const n = peers.length;
      const median = n < 3 ? null : (peers[Math.floor(n / 2)] + peers[Math.floor((n - 1) / 2)]) / 2;
      return { ...c, n, median, lift: median === null || median === 0 ? null : c.value / median };
    })
    .sort((a, b) => (b.lift ?? -1) - (a.lift ?? -1));
}
export function compare(records: Receipt[], rows: Reading[], hours: number) {
  const none = 'No reliable winner. ';
  if (records.length < 2 || records.some((r) => r.parent !== records[0].parent))
    return none + 'Bring two cuts from the same master.';
  const { goal, network } = records[0].master;
  const scores = records.map((r) => {
    const matches = rows.filter(
      (x) => x.channel === network && x.hours === hours && x.revision === r.revision,
    );
    const row = matches[0];
    return matches.length === 1 && (row.values[0] ?? 0) >= distributionFloor
      ? metric(row, goal)
      : null;
  });
  if (scores.some((v) => v === null))
    return (
      none +
      'Match a single post per cut, with at least ' +
      distributionFloor +
      ' views each and the chosen metric at ' +
      hours +
      'h on ' +
      network +
      '.'
    );
  const result = scores.map((v, i) => records[i].slot + ' ' + Number(v).toFixed(2)).join(' · ');
  return (
    result +
    ' · ' +
    goal +
    '. ' +
    none +
    (new Set(scores).size === 1
      ? 'The readings match.'
      : 'One observation per opening cannot separate the hook from audience and posting time. Test the leading approach again on another topic.')
  );
}
export function distinct(words: string[]) {
  return (
    words.length >= 2 &&
    words.length <= 5 &&
    words.every(
      (w, i) => simple.safeParse(w).success && !words.slice(0, i).some((old) => same(w, old)),
    )
  );
}
