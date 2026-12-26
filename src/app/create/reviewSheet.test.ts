import { test, expect } from '@jest/globals';
import { reviewSheet } from './story/reviewSheet';
const rows = Array.from({ length: 8 }, (_, i) => ({
  text: 'Sentence ' + (i + 1), heading: 'Screen ' + (i + 1),
  start: i * 4, end: i * 4 + 4, photo: 0, credit: '',
}));
test('preserves every timed scene, including the ending and credits', () => {
  const text = reviewSheet(rows, 'Clip A · Clip B · AI narration');
  expect(text.match(/Speech matches/g)).toHaveLength(8);
  expect(text).toContain('28.00–32.00 s');
  expect(text).toContain('Sentence 8');
  expect(text).toContain('Clip A · Clip B · AI narration');
});
test('rejects missing credits, incomplete and overlapping timelines', () => {
  expect(() => reviewSheet(rows, ' ')).toThrow();
  expect(() => reviewSheet([], 'A')).toThrow();
  expect(() => reviewSheet([rows[0], rows[0]], 'A')).toThrow();
});
