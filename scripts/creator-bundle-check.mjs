import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const publicBuild = Boolean(process.env.VERCEL) || process.env.NEXT_PUBLIC_LOCAL_FILM_TEST !== '1';
function check(data, hosted) {
  const markers = ['MPDEE_STUDIO_OPENAI_API_KEY', '.dpapi', 'api.openai.com'];
  if (hosted) markers.push('127.0.0.1:39793', '127.0.0.1:39792');
  if (markers.some(marker => data.includes(marker))) {
    throw new Error('Studio private marker in a client bundle. Hold this deployment.');
  }
}
assert.throws(() => check('http://127.0.0.1:39793/film', true));
assert.throws(() => check('.dpapi', false));
check('http://127.0.0.1:39793/film', false);
const root = join('.next', 'static');
const files = readdirSync(root, { recursive: true }).filter(name => name.endsWith('.js'));
assert(files.length > 0, 'No browser bundles to verify');
for (const file of files) check(readFileSync(join(root, file)), publicBuild);
console.log('Studio checked', files.length, 'browser bundles for private markers.', publicBuild ? 'Public build.' : 'Local pilot.');
