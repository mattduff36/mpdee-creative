import type { Project } from './local';

export function subject(topic: string) {
  if (/\b(derwent|history|historic|heritage|hidden britain|local past|railway|canals?)\b/i.test(topic)) return 'atlas';
  if (/\b(cars?|automotive|motoring|vehicles?|mot|mileage)\b/i.test(topic)) return 'garage';
  if (/\b(caf[eé]s?|coffee|espresso|latte)(?!\w)/i.test(topic)) return 'cup';
  return null;
}

// This timeline is shared by seeking, preview, burn-in, MP4 and subtitle export.
// Keep existing fixed cuts for footage, other templates and non-directed projects.
export function cuts(p: Project) {
  const total = p.end - p.start;
  if (p.source || p.style !== 'Explainer' || !subject(p.idea) || p.words.length !== 3)
    return [0, total / 3, total * 2 / 3, total];
  const cost = p.words.map((s, i) => Math.max(24, Array.from(s.trim()).length) + (i === 2 ? 8 : 0));
  const sum = cost.reduce((a,b) => a+b, 0);
  const base = Math.min(1.25, total / 6);
  const at = (v: number, n: number) => Math.round((n * base + (total - 3 * base) * v / sum) * 1000) / 1000;
  return [0, at(cost[0],1), at(cost[0]+cost[1],2), total];
}
export function sceneAt(p: Project, seconds: number) {
  const bounds = cuts(p);
  const i = seconds < bounds[1] ? 0 : seconds < bounds[2] ? 1 : 2;
  return { i, u: Math.max(0, Math.min(.999999, (seconds - bounds[i]) / (bounds[i+1] - bounds[i]))) };
}
export function sceneSeek(p: Project, i: number) {
  const times = cuts(p);
  return times[i] + Math.min(1, .5 * (times[i+1] - times[i]));
}

// Only animate explicit odometer comparisons. Do not interpret years or prices.
export function readings(p: Project) {
  if (!/\b(mileage|odometer|miles)\b/i.test(p.idea+' '+p.words[1])) return null;
  const parsed=/\bfrom\s+(\d{1,3},\d{3}|\d{5,6})\s+to\s+(\d{1,3},\d{3}|\d{5,6})(?![\d,\w]|\.\d)/i.exec(p.words[1]);
  if (!parsed) return null;
  const values=parsed.slice(1).map(s=>Number(s.replace(',','')));
  return values[0]===values[1] ? null : {start:parsed[1],finish:parsed[2],fall:values[0]>values[1]};
}
