// Resolve local clock values explicitly. Do not silently shift DST gaps or folds.
export function wall(utc: number, zone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(utc);
  const get = (k: string) => parts.find((p) => p.type === k)?.value;
  return (
    get('year') + '-' + get('month') + '-' + get('day') + 'T' + get('hour') + ':' + get('minute')
  );
}
export function instants(local: string, zone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return [];
  try {
    const base = Date.parse(local + 'Z');
    if (!Number.isFinite(base)) return [];
    const options = new Set<number>();
    for (const shift of [-86400000, 0, 86400000]) {
      const offset = Date.parse(wall(base + shift, zone) + 'Z') - (base + shift);
      const result = base - offset;
      if (wall(result, zone) === local) options.add(result);
    }
    return [...options].sort((a, b) => a - b);
  } catch {
    return [];
  }
}
