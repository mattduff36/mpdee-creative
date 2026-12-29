'use client';
import Link from 'next/link';
import { useState, useRef, useEffect } from 'react';
import { destinations, formats, initial, draw, type Project } from './local';
import { ink } from './brand';

type Shot = { bitmap: ImageBitmap; bytes: number; x: number; y: number; zoom: number };
type Reel = { bitmap: ImageBitmap; file: File };
type Review = { draft: Project; reel?: Reel };
const blank = { name: '', audience: '', offer: '', detail: '', cta: '', url: '' };
const titles = {
  name: 'Business or creator name',
  audience: 'Audience',
  offer: 'Offer or lesson topic',
  detail: 'One specific detail or step',
  cta: 'Call to action (optional)',
  url: 'HTTPS link for post copy (optional)',
};
const placeholders = {
  name: 'Your name',
  audience: 'Who is this for?',
  offer: 'What are you offering or teaching?',
  detail: 'Exact price, date or practical step',
  cta: 'What should viewers do next?',
  url: 'https://example.org/page',
};
function crop(g: CanvasRenderingContext2D, s: Shot, size: number, y: number) {
  const { width: w, height: h } = s.bitmap,
    cut = Math.min(w, h) / s.zoom;
  g.drawImage(
    s.bitmap,
    ((w - cut) * s.x) / 100,
    ((h - cut) * s.y) / 100,
    cut,
    cut,
    0,
    y,
    size,
    size,
  );
}
function View({ shot }: { shot: Shot }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 256, 256);
    crop(g, shot, 256, 0);
  }, [shot]);
  return <canvas ref={ref} width={256} height={256} aria-label="Selected square crop" />;
}
function Scene({ review, i }: { review: Review; i: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    draw(
      ref.current!,
      review.draft,
      (review.draft.end * (i + 0.5)) / 3,
      undefined,
      review.reel?.bitmap,
    );
  }, [review, i]);
  return <canvas ref={ref} aria-label={'Scene ' + (i + 1) + ': ' + review.draft.words[i]} />;
}
function safeLink(s: string) {
  if (!s) return true;
  try {
    const u = new URL(s);
    return (
      /^https:\/\//i.test(s) &&
      !/[\s\\]/.test(s) &&
      !!u.hostname &&
      !u.username &&
      !u.password &&
      u.hostname.length > 0
    );
  } catch {
    return false;
  }
}
export default function Business({ start }: { start: (review: Review) => void }) {
  const [fields, setFields] = useState(blank),
    [educate, teach] = useState(false);
  const [colour, primary] = useState('#19304f'),
    [secondary, accent] = useState('#ffc06a');
  const [ratio, shape] = useState<Project['ratio']>('Vertical');
  const [shots, setShots] = useState<(Shot | null)[]>([null, null, null]),
    saved = useRef(shots);
  const [rights, allow] = useState(false),
    [busy, work] = useState(false),
    [status, say] = useState('');
  const [review, show] = useState<Review>(),
    [ok, confirm] = useState(false);
  const token = useRef(0),
    held = useRef<ImageBitmap | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  function clear() {
    saved.current.forEach((s) => s?.bitmap.close());
    saved.current = [null, null, null];
    held.current?.close();
    held.current = null;
  }
  useEffect(
    () => () => {
      token.current++;
      clear();
    },
    [],
  );
  function jump() {
    requestAnimationFrame(() => {
      title.current?.focus();
      title.current?.scrollIntoView({ block: 'start' });
    });
  }
  function replace(i: number, next: Shot | null) {
    const prev = saved.current[i];
    if (prev?.bitmap !== next?.bitmap) prev?.bitmap.close();
    saved.current = saved.current.map((s, j) => (j === i ? next : s));
    setShots(saved.current);
  }
  async function choose(i: number, f: File) {
    const id = ++token.current;
    work(true);
    say('Checking photo…');
    try {
      if (
        f.size + shots.reduce((sum, s, j) => sum + (i === j ? 0 : (s?.bytes ?? 0)), 0) >
        12 * 1048576
      )
        throw Error('Choose smaller photos. The three together must fit in 12 MiB.');
      const img = await (await import('./device')).picture(f);
      if (id !== token.current) {
        img.close();
        return;
      }
      replace(i, { bitmap: img, x: 50, y: 50, zoom: 1, bytes: f.size });
      say('Photo ' + (i + 1) + ' ready. Adjust its crop below.');
    } catch {
      say(
        'Photo rejected. Choose a valid PNG or JPEG within the limits. Any earlier photo is unchanged.',
      );
    } finally {
      if (id === token.current) work(false);
    }
  }
  const invalidLink = !safeLink(fields.url.trim());
  async function build() {
    if (busy || !rights) return;
    const [name, audience, offer, detail, cta, url] = [
      fields.name,
      fields.audience,
      fields.offer,
      fields.detail,
      fields.cta,
      fields.url,
    ].map((s) => s.trim());
    if (!name || !audience || !offer || !detail) {
      say('Enter a name, audience, topic and one detail.');
      return;
    }
    if (!safeLink(url)) {
      document.getElementById('brand-url')?.focus();
      return;
    }
    const id = ++token.current;
    work(true);
    say('Preparing the scenes…');
    try {
      const available = shots.filter((s): s is Shot => !!s);
      let reel: Reel | undefined;
      if (available.length) {
        const c = document.createElement('canvas');
        c.width = 960;
        c.height = 2880;
        const g = c.getContext('2d')!;
        g.fillStyle = '#fff';
        g.fillRect(0, 0, 960, 2880);
        for (let n = 0; n < 3; n++)
          crop(g, shots[n] ?? available[n % available.length], 960, n * 960);
        const blob = await new Promise<Blob | null>((resolve) =>
          c.toBlob(resolve, 'image/jpeg', 0.91),
        );
        c.width = 0;
        if (!blob || blob.size > 6 * 1048576) throw Error();
        const bitmap = await createImageBitmap(blob);
        if (id !== token.current) {
          bitmap.close();
          return;
        }
        held.current = bitmap;
        reel = { bitmap, file: new File([blob], 'scenes.jpg', { type: 'image/jpeg' }) };
      }
      const join = (...lines: string[]) => lines.filter(Boolean).join('\n');
      const target = 'For ' + audience;
      const included = /\bincluded[.!]?$/i.test(detail);
      const prompt = included ? 'What’s included?' : educate ? 'What to try' : 'A closer look';
      const caption = [cta, url].filter(Boolean).join(' ');
      const draft: Project = {
        ...initial(),
        title: name,
        idea: offer.slice(0, 44),
        kind: educate ? 'Tutorial' : 'Announcement',
        style: reel ? 'Brand photos' : 'Brand',
        colour,
        secondary,
        ratio,
        end: 15,
        words: [offer, detail, cta || target],
        notes: {
          YouTube: join(offer + ' | ' + name, target, detail, cta, url),
          Instagram: join(prompt, detail, offer + ' · ' + name, caption).replace(/\n/g,'\n\n'),
          TikTok: join(offer + ' — ' + detail, caption),
          Facebook: join(target + ' · ' + name, offer, detail, caption),
        },
      };
      show({ draft, reel });
      confirm(false);
      say('');
      jump();
    } catch {
      say('Could not prepare the pictures. Try fewer or smaller files.');
    } finally {
      if (id === token.current) work(false);
    }
  }
  const draft = review?.draft;
  function revise(changes: Partial<Project>) {
    if (review) {
      show({ ...review, draft: { ...review.draft, ...changes } });
      confirm(false);
    }
  }
  return (
    <main className="maker business">
      <header>
        <Link href="/">
          MPDEE <strong>Studio</strong>
        </Link>
        <Link href="/create">Full editor</Link>
        <Link href="/create/privacy">Privacy</Link>
      </header>
      <h1 tabIndex={-1} ref={title}>
        {review ? 'Review your story' : 'Make a video for your brand'}
      </h1>
      {review && draft ? (
        <>
          <p>
            Three scenes · 15 seconds. Check the crops, wording, price and link. Changes to captions
            and post copy are independent.
          </p>
          <div className="brandScenes">
            {draft.words.map((w, i) => (
              <div key={i}>
                <Scene review={review} i={i} />
                <label>
                  Scene {i + 1} · {i * 5}–{i * 5 + 5}s
                  <input
                    value={w}
                    maxLength={64}
                    onChange={(e) =>
                      revise({ words: draft.words.map((v, j) => (i === j ? e.target.value : v)) })
                    }
                  />
                </label>
              </div>
            ))}
          </div>
          <h2>Review your posts</h2>
          <div className="brandPosts">
            {destinations.map((n) => (
              <label key={n}>
                {n} copy
                <textarea
                  maxLength={600}
                  rows={6}
                  value={draft.notes[n]}
                  onChange={(e) => revise({ notes: { ...draft.notes, [n]: e.target.value } })}
                />
              </label>
            ))}
          </div>
          <label>
            <input type="checkbox" checked={ok} onChange={(e) => confirm(e.target.checked)} />I
            checked these scenes and posts. I have permission to use this content.
          </label>
          <p>
            Continue to preview, optionally add your own WAV or replace the pictures with one video,
            then export. Only the approved crops continue. Your uncut originals stay with you.
          </p>
          <button
            className="primary"
            disabled={
              !ok ||
              draft.words.some((s) => !s.trim()) ||
              destinations.some((n) => !draft.notes[n].trim())
            }
            onClick={() => {
              held.current = null;
              start(review);
            }}
          >
            Use in editor
          </button>
          <button
            onClick={() => {
              if (
                !window.confirm(
                  'Return to your brief? Changes made on this review screen will be lost.',
                )
              )
                return;
              held.current?.close();
              held.current = null;
              show(undefined);
              jump();
            }}
          >
            Revise brief
          </button>
        </>
      ) : (
        <>
          <p>
            Turn your details into a three-scene video and four editable posts. This free template
            runs on your device. Lessons add step numbers to your media. No AI service, sign-in or
            automatic posting.
          </p>
          <fieldset disabled={busy} className="controls">
            <div className="brandPosts">
              <label>
                Purpose
                <select
                  value={educate ? 'lesson' : 'promo'}
                  onChange={(e) => teach(e.target.value === 'lesson')}
                >
                  <option value="promo">Promote an offer</option>
                  <option value="lesson">Teach one idea</option>
                </select>
              </label>
              <label>
                Format
                <select value={ratio} onChange={(e) => shape(e.target.value as Project['ratio'])}>
                  {Object.keys(formats).map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              {(Object.keys(blank) as (keyof typeof blank)[]).map((k) => (
                <label key={k}>
                  {titles[k]}
                  <input
                    autoComplete="off"
                    required={!['cta', 'url'].includes(k)}
                    type={k === 'url' ? 'url' : 'text'}
                    id={'brand-'+k}
                    aria-invalid={k==='url' && invalidLink}
                    aria-describedby={k==='url' && invalidLink ? 'brand-link-error' : undefined}
                    maxLength={k === 'url' ? 200 : k === 'audience' ? 58 : 64}
                    value={fields[k]}
                    placeholder={placeholders[k]}
                    onChange={(e) => setFields({ ...fields, [k]: e.target.value })}
                  />
                  {k==='url' && invalidLink && <small role="alert" id="brand-link-error">
                    Use a complete HTTPS link without sign-in details or spaces.
                  </small>}
                </label>
              ))}
            </div>
            <div className="pair">
              {[colour, secondary].map((value, i) => (
                <label
                  key={i}
                  style={{ background: value, color: ink(value), padding: 14, borderRadius: 14 }}
                >
                  {i ? 'Closing colour' : 'Brand colour'}
                  <input
                    type="color"
                    value={value}
                    onChange={(e) => (i ? accent : primary)(e.target.value)}
                  />
                </label>
              ))}
            </div>
            <h2>Your photos · optional</h2>
            <p>
              Choose up to three PNG or JPEG photos. Up to 6 MiB and 8 megapixels each, 12 MiB
              combined. Empty spaces reuse a selected photo. Without photos, Studio uses topic icons or text cards. Add footage or voice in the editor.
            </p>
            <label>
              <input
                type="checkbox"
                checked={rights}
                onChange={(e) => {
                  allow(e.target.checked);
                  if (!e.target.checked) {
                    clear();
                    setShots(saved.current);
                    say('Photos cleared.');
                  }
                }}
              />
              I have the rights to use the details and media I provide.
            </label>
            <div className="brandScenes">
              {shots.map((s, i) => (
                <div key={i}>
                  <label>
                    Photo {i + 1}
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      disabled={!rights}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void choose(i, f);
                      }}
                    />
                  </label>
                  {s && (
                    <>
                      <View shot={s} />
                      {(['zoom', 'x', 'y'] as const).map((k) => (
                        <label key={k}>
                          {{ zoom: 'Zoom', x: 'Horizontal focus', y: 'Vertical focus' }[k]} {i + 1}
                          <input
                            type="range"
                            min={k === 'zoom' ? 1 : 0}
                            max={k === 'zoom' ? 3 : 100}
                            step={k === 'zoom' ? 0.05 : 1}
                            value={s[k]}
                            onChange={(e) => replace(i, { ...s, [k]: Number(e.target.value) })}
                          />
                        </label>
                      ))}
                      <button onClick={() => replace(i, null)}>Remove photo {i + 1}</button>
                    </>
                  )}
                </div>
              ))}
            </div>
            <button disabled={!rights} className="primary" onClick={build}>
              Build my scenes
            </button>
          </fieldset>
        </>
      )}
      {status && <p role="status">{status}</p>}
    </main>
  );
}
