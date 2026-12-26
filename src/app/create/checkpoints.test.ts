import { expect, test } from '@jest/globals';
import { checkpoints, worksheet } from './checkpoints';
test('elapsed hours across UK clock change and UTC year boundary', () => {
  const t = Date.parse('2026-03-29T12:00Z');
  const rows = checkpoints('2026-03-28','12:00',t);
  expect(rows.map(x=>x.utc)).toEqual([29,30,31].map(day=>'2026-03-'+day+'T12:00:00.000Z'));
  expect(checkpoints('2026-12-31','23:59',Date.parse('2027-01-04T00:00Z'))[2].utc).toBe('2027-01-03T23:59:00.000Z');
});
test('never invent a missing time or accept a future publication', () => {
  for(const [d,t] of [['2026-02-29','10:00'],['2026-12-01',''],['2027-01-01','00:00']])
    expect(checkpoints(d,t,Date.parse('2026-12-10T00:00Z'))).toEqual([]);
});
test('distinguishes a missed window from a pending or due measurement',()=>{
  const t=Date.parse('2026-01-03T06:00Z');
  expect(checkpoints('2026-01-01','06:00',t).map(x=>x.state)).toEqual(['Window passed','Check now','Upcoming']);
  expect(checkpoints('2026-01-01','06:00',t+900001)[1].state).toBe('Window passed');
});
test('download contains only this post and three empty observation rows', () => {
  const post = { network: 'YouTube', date: '2026-05-01', url: 'https://youtu.be/abcdefghijk' };
  const now = Date.parse('2026-05-04T00:00Z');
  const lines = worksheet(post, '08:22', now).split('\r\n');
  expect(lines).toHaveLength(4);
  for (const line of lines.slice(1)) {
    expect(line.split(',')).toHaveLength(12);
    expect(line.endsWith(',,,,,,,')).toBe(true);
    expect(line).toContain(post.url);
  }
  expect(worksheet({ ...post, url: '=1+1' }, '08:22', now)).toBe('');
  expect(worksheet({ ...post, network: '=1+1' }, '08:22', now)).toBe('');
  expect(worksheet(post, '', now)).toBe('');
});
