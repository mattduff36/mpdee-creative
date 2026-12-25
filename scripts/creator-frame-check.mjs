// Offline regression check for whole-second silent exports.
// node scripts/creator-frame-check.mjs clip.mp4 12 720 1280
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const [path, seconds, width, height] = process.argv.slice(2);
const duration = Number(seconds);
assert(path && Number.isInteger(duration) && duration > 0 && duration <= 60);
const file = resolve(path);
const { streams, frames } = JSON.parse(
  execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_streams',
      '-show_frames',
      '-show_entries',
      'stream=duration,codec_name,width,height:frame=best_effort_timestamp_time,key_frame',
      '-of',
      'json',
      file,
    ],
    { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
  ),
);
assert.equal(streams.length, 1);
const [v] = streams;
assert.equal(v.codec_name, 'h264');
assert.equal(v.width, Number(width));
assert.equal(v.height, Number(height));
assert(Math.abs(Number(v.duration) - duration) < 0.001);
assert.equal(frames.length, duration * 30);
for (const [i, frame] of frames.entries()) {
  assert(
    Math.abs(Number(frame.best_effort_timestamp_time) - i / 30) < 0.00001,
    'Invalid timestamp at frame ' + i,
  );
  if (i % 60 === 0) assert.equal(frame.key_frame, 1);
}
execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-threads', '2', '-i', file, '-f', 'null', '-']);
console.log(
  'PASS',
  frames.length,
  'frames, continuous 30 fps, H.264, silent, seek points and decode',
);
