export const windows = [24, 48, 72] as const;

export function checkpoints(date: string, clock: string, now: number) {
  const exact = date + 'T' + clock + ':00.000Z';
  const start = Date.parse(exact);
  if (!Number.isFinite(now) || !Number.isFinite(start) ||
      new Date(start).toISOString() !== exact || start > now) return [];
  return windows.map((hours) => {
    const due = start + hours * 3_600_000;
    const delta = now - due;
    return {
      hours,
      utc: new Date(due).toISOString(),
      state: delta < -900_000 ? 'Upcoming' : delta > 900_000 ? 'Window passed' : 'Check now',
    };
  });
}

export function worksheet(
  post: { network: string; date: string; url: string },
  clock: string,
  now: number,
) {
  const checks = checkpoints(post.date, clock, now);
  if (!checks.length || !/^(YouTube|Facebook|TikTok|Instagram)$/.test(post.network) ||
      !/^https:\/\/[^\s"]+$/.test(post.url)) return '';
  const lines = [
    'Platform,Post,Published UTC,Hours,Due UTC,Observed UTC,Views,Reach,Interactions,Link clicks,Average watch seconds,Completion percent',
  ];
  for (const c of checks) {
    lines.push([
      post.network, '"' + post.url + '"', post.date + 'T' + clock + 'Z', c.hours, c.utc,
      '', '', '', '', '', '', '',
    ].join(','));
  }
  return lines.join('\r\n');
}
