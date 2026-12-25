'use client';
import { useState } from 'react';
import { formats, cues, download, destinations, Network, Project } from './local';
const checks: Record<Network, string> = {
  YouTube: 'Check the Shorts title, visibility and audience.',
  Instagram: 'Check the Reel cover, feed crop and caption.',
  Facebook: 'Confirm the Page, Reel audience and caption.',
  TikTok: 'Review cover, AI label, permissions and caption.',
};
export default function Planner({ p, clip }: { p: Project; clip: File | null }) {
  const [chosen, select] = useState<Network[]>([]),
    [message, say] = useState(''),
    [busy, work] = useState(false);
  const ready =
    !!clip && !!p.title.trim() && chosen.length > 0 && chosen.every((n) => p.notes[n].trim());
  async function pack() {
    if (!clip || !ready || busy) return;
    work(true);
    say('Preparing files on this device…');
    try {
      const { zipSync, strToU8 } = await import('fflate');
      const video = clip.name.endsWith('.mp4') ? 'video.mp4' : 'video.webm';
      const files: Record<string, Uint8Array> = {
        [video]: new Uint8Array(await clip.arrayBuffer()),
        'captions.srt': strToU8(cues(p)),
      };
      for (const name of chosen) {
        files[name + '/caption.txt'] = strToU8(p.notes[name]);
        files[name + '/title.txt'] = strToU8(p.title);
        files[name + '/metadata.json'] = strToU8(
          JSON.stringify(
            {
              destination: name,
              title: p.title,
              description: p.notes[name],
              video,
              ratio: p.ratio,
              dimensions: formats[p.ratio],
              mimeType: clip.type,
              captions: 'captions.srt',
              state: 'manual review',
              check: checks[name],
            },
            null,
            2,
          ),
        );
      }
      files['Review.txt'] = strToU8(
        [
          video === 'video.webm'
            ? 'WebM video. Check destination support. Renaming does not convert it to MP4.'
            : 'MP4 video. Verify playback and sound before publishing.',
          'Manual upload only. Nothing has been posted or scheduled.',
          'One shared video. Review playback, file compatibility, captions and rights before posting.',
          ...chosen.map((n) => n + ' - ' + checks[n]),
        ].join('\n'),
      );
      download(
        new Blob([new Uint8Array(zipSync(files, { level: 0 }))], { type: 'application/zip' }),
        'studio-pack.zip',
      );
      say('Download requested. Nothing has been posted.');
    } catch {
      say('Pack unavailable. Download your video, captions and text separately.');
    } finally {
      work(false);
    }
  }
  return (
    <fieldset disabled={busy}>
      <legend>Plan your posts</legend>
      <p>
        Choose destinations for one download. Use the description editor above for each. Scheduling
        and automatic posting are unavailable.
      </p>
      {destinations.map((n) => (
        <div key={n}>
          <label>
            <input
              type="checkbox"
              checked={chosen.includes(n)}
              onChange={(e) => {
                say('');
                select(e.target.checked ? [...chosen, n] : chosen.filter((x) => x !== n));
              }}
            />
            Include {n}
          </label>
          {chosen.includes(n) && (
            <p style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
              <strong>{p.notes[n].trim() || 'Add a description above.'}</strong>
              <br />
              {checks[n]}
            </p>
          )}
        </div>
      ))}
      {!clip ? (
        <p>Confirm rights and export the current video first.</p>
      ) : (
        <p>
          {p.title || 'Add a title'} · {p.ratio} · {clip.name.endsWith('.mp4') ? 'MP4' : 'WebM'} ·{' '}
          {(clip.size / 1048576).toFixed(1)} MiB.{' '}
          {p.ratio !== 'Vertical' ? 'Review framing for vertical feeds. ' : ''}
          {!clip.name.endsWith('.mp4') || clip.size > 3670016
            ? 'Use manual upload and check format support. This file cannot go to Buffer here.'
            : ''}
        </p>
      )}
      <button disabled={!ready} onClick={pack}>
        Download selected pack
      </button>
      <p aria-live="polite">{message}</p>
    </fieldset>
  );
}
