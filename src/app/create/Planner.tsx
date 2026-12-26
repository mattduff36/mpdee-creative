'use client';
import { fingerprint, manualLog } from './packRevision';
import { coverFrame } from './cover';
import { useEffect, useRef, useState } from 'react';
import { formats, cues, download, destinations, Network, Project } from './local';
const checks: Record<Network, string> = {
  YouTube: 'Check the Shorts title, visibility and audience.',
  Instagram: 'Check the Reel cover, feed crop and caption.',
  Facebook: 'Confirm the Page, Reel audience and caption.',
  TikTok: 'Review cover, AI label, permissions and caption.',
};
export default function Planner({ p, clip, track }: { p: Project; clip: File | null; track?: {srt:string; times:number[];sourceCredit?:string} }) {
  const [chosen, select] = useState<Network[]>([]),
    [message, say] = useState(''),
    [busy, work] = useState(false);
  const [frame, chooseFrame] = useState(0);
  const [preview, setPreview] = useState<{
    file: File; index: number; url?: string; image?: Blob; seconds?: number;
  } | null>(null);
  const [disclosure, setDisclosure] = useState('Review required');
  const revision = useRef<AbortController | null>(null);
  useEffect(() => {
    say('');
    const token = new AbortController();
    revision.current = token;
    return () => token.abort();
  }, [p, clip, frame, disclosure]);
  useEffect(() => {
    chooseFrame(0);
  }, [clip]);
  useEffect(() => {
    setDisclosure('Review required');
  }, [clip,p.notes,p.title]);
  // Clip identity already binds all rendered fields. Avoid decoding again on copy edits.
  const timesKey = JSON.stringify([p.words, p.start, p.end, p.idea, p.style, p.ratio, p.source, track?.times]);
  useEffect(() => {
    setPreview(null);
    if (!clip) return;
    const controller = new AbortController();
    let url: string | undefined;
    coverFrame(clip, p, frame, controller.signal, track?.times[frame]).then(({image,seconds}) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(image);
      setPreview({file:clip,index:frame,image,url,seconds});
    }).catch(() => {
      if (!controller.signal.aborted) setPreview({file:clip,index:frame});
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip,frame,timesKey]);
  const cover = preview?.file === clip && preview?.index === frame ? preview : null;
  const ready =
    !!clip && !!cover && !!p.title.trim() && chosen.length > 0 && chosen.every((n) => p.notes[n].trim());
  async function pack() {
    if (!clip || !ready || busy) return;
    const current = revision.current;
    if (!current || current.signal.aborted) return;
    work(true);
    say('Preparing files on this device…');
    try {
      const { zipSync, strToU8 } = await import('fflate');
      const video = clip.name.endsWith('.mp4') ? 'video.mp4' : 'video.webm';
      const files: Record<string, Uint8Array> = {
        [video]: new Uint8Array(await clip.arrayBuffer()),
        'captions.srt': strToU8(track?.srt ?? cues(p)),
      };
      if (cover?.image) files['cover.jpg'] = new Uint8Array(await cover.image.arrayBuffer());
      const revisionId=await fingerprint(files[video]);
      files['Post checks.csv']=strToU8(manualLog(revisionId,chosen));
      const guidance = [
        ...(track?.sourceCredit ? ['Source and usage rights need review before publication.',track.sourceCredit] : ['You confirmed usage rights in Studio. Keep the source permissions with your private project.']),
        'Check permission to publish each face, voice, photograph and recording on the chosen channels.',
        'Include any required credits in each caption. Verify advertising and AI disclosures before posting.',
        'Disclosure review - ' + disclosure,
        cover?.image
          ? 'Cover from ' + cover.seconds + ' seconds. If a channel only accepts a frame, select this moment in the video.'
          : 'No cover could be decoded on this device. Select a frame in the destination app.',
        'Text is visible in the video. Check the preview before enabling a second layer of captions.',
      ];
      files['Rights and cover.txt'] = strToU8(guidance.join('\n'));
      for (const name of chosen) {
        files[name + '/Steps.txt'] = strToU8([
          'Open ' + name + ' and confirm the destination account.',
          'Select ' + video + ' from the main folder. Copy the title and caption from this folder.',
          checks[name], ...guidance, 'Check visibility and playback before choosing whether to publish.',
        ].join('\n'));
        files[name + '/caption.txt'] = strToU8(p.notes[name]);
        files[name + '/title.txt'] = strToU8(p.title);
        files[name + '/metadata.json'] = strToU8(
          JSON.stringify(
            {
              destination: name,
              revisionId,
              title: p.title,
              description: p.notes[name],
              video,
              ratio: p.ratio,
              dimensions: formats[p.ratio],
              mimeType: clip.type,
              captions: 'captions.srt',
              cover: cover?.image ? 'cover.jpg' : null,
              coverSeconds: cover?.seconds ?? null,
              rights: track?.sourceCredit ? 'review required' : 'creator confirmed at export',
              sourceCredit: track?.sourceCredit,
              disclosure,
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
          'Video SHA-256 '+revisionId,
          'Keep Post checks.csv private. Use UTC YYYY-MM-DD HH:MM and plain text IDs. Return to Already posted? in the editor to compare completed sheets. After publishing, add each native post ID and URL. Record cumulative counts at 24, 48 and 72 hours in UTC. Leave missing figures blank. Use zero only if reported.',
          'Compare the same channel at the same age. Verify public visibility before changing a hook. If distribution is healthy but completion is weak, test one different opening. If completion is strong and clicks are weak, test one clearer closing action.',
          'Manual upload only. Nothing has been posted or scheduled.',
          'One shared video. Review playback, file compatibility, captions and rights before posting.',
          ...chosen.map((n) => n + ' - ' + checks[n]),
        ].join('\n'),
      );
      if (current.signal.aborted) {
        say('Your project changed. Review it and download again.');
        return;
      }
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
      {clip && (
        <div className="coverChoice">
          <label>
            Cover frame
            <select value={frame} onChange={e=>chooseFrame(Number(e.target.value))}>
              {['Opening','Key point','Ending'].map((label,i)=>
                <option key={label} value={i}>{label}</option>
              )}
            </select>
          </label>
          {!cover ? <p role="status">Reading the exported video...</p> : cover.url ? (
            <figure style={{margin:'12px 0'}}>
              {/* Local, short-lived object URL. No remote optimisation. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cover.url} alt={'Selected cover frame. '+p.words[frame]}
                style={{width:'auto',height:'auto',maxWidth:'100%',maxHeight:240}} />
              <figcaption>Cover at {cover.seconds}s · Included as a JPEG. Some apps ask you to select a frame instead.</figcaption>
            </figure>
          ) : <p>Cover unavailable here. Your pack still works. Select a frame in the destination app.</p>}
          <label>
            Advertising and AI disclosures
            <select value={disclosure} onChange={e=>setDisclosure(e.target.value)}>
              <option>Review required</option>
              <option>Included in the post copy</option>
              <option>Apply in each destination app</option>
              <option>Reviewed and not required</option>
            </select>
          </label>
          <p>{track?.sourceCredit ? 'Source permissions need review.' : 'You confirmed usage rights.'} Check credits and disclosures separately for each channel.</p>
        </div>
      )}
      <button disabled={!ready} onClick={pack}>
        Download selected pack
      </button>
      <p aria-live="polite">{message}</p>
    </fieldset>
  );
}
