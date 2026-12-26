import { validate, type Beat } from './timeline';

export function reviewSheet(rows: Beat[], source: string) {
  validate(rows);
  if (!source.trim()) throw Error('Missing source details.');
  return [
    'MPDEE Studio · Private review',
    'Check the first promise, the supporting footage and the final takeaway.',
    'Review needed before sharing. No publishing permission is recorded here.',
    '',
    ...rows.map((r, i) =>
      (i + 1) + '. ' + r.start.toFixed(2) + '–' + r.end.toFixed(2) + ' s · ' + r.heading +
      '\n' + r.text + '\n[ ] Speech matches  [ ] Picture supports the words  [ ] Readable on a phone\n'),
    'Sources and disclosure',
    source,
    '',
    'Confirm each source, the right to use it and the AI disclosure in the destination app.',
  ].join('\n');
}
