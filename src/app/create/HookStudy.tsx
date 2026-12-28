'use client';
import {nextCheck,blank,type Effort} from './nextCheck';
import { useEffect, useRef, useState } from 'react';
import { draw, download, destinations, type Network } from './local';
import { frames } from './frames';
import { picture } from './device';
import { fingerprint, manualLog } from './packRevision';
import {
  compare,
  distinct,
  goals,
  letters,
  rank,
  receipt,
  reopen,
  social,
  suggestions,
  version,
  type Goal,
  type Master,
  type Reading,
  type Receipt,
} from './openingEvidence';

function Compare({
  master,
  hooks,
  photo,
}: {
  master: Master;
  hooks: string[];
  photo?: ImageBitmap;
}) {
  const [at, seek] = useState(1);
  const refs = useRef<(HTMLCanvasElement | null)[]>([]);
  const [playing, play] = useState(false);
  useEffect(() => {
    hooks.forEach((hook, i) => {
      const canvas = refs.current[i];
      if (canvas) draw(canvas, version(master, hook), at, undefined, photo);
    });
  }, [at, master, hooks, photo]);
  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    const id = setInterval(() => {
      const t = (performance.now() - start) / 1000;
      seek(Math.min(11.97, t));
      if (t >= 12) play(false);
    }, 100);
    return () => clearInterval(id);
  }, [playing]);
  return (
    <>
      <div className="hookGrid">
        {hooks.map((_, i) => (
          <figure key={i}>
            <canvas
              ref={(c) => {
                refs.current[i] = c;
              }}
              aria-label={'Preview ' + letters[i] + ' · ' + hooks[i]}
            />
            <figcaption>
              {letters[i]} · {hooks[i]}
            </figcaption>
          </figure>
        ))}
      </div>
      <label>
        Compare at {at.toFixed(1)} seconds
        <input
          type="range"
          min={0}
          max={11.97}
          step={0.01}
          value={at}
          onChange={(e) => {
            play(false);
            seek(Number(e.target.value));
          }}
        />
      </label>
      <button type="button" onClick={() => play(!playing)}>
        {playing ? 'Pause previews' : 'Play together from start'}
      </button>
    </>
  );
}

async function decoded(blob: Blob) {
  const v = document.createElement('video');
  const url = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve, reject) => {
      const fail = () => reject(Error('Check failed. This device could not decode the export.'));
      const timeout = setTimeout(fail, 9000);
      v.onerror = () => {
        clearTimeout(timeout);
        fail();
      };
      v.onloadeddata = () => {
        clearTimeout(timeout);
        if (v.videoWidth !== 720 || v.videoHeight !== 1280 || Math.abs(v.duration - 12) > 0.12)
          fail();
        else resolve();
      };
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.src = url;
    });
  } finally {
    v.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}
const utc = (t: number) => new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
const asText = (s: string) => new Blob([s], { type: 'text/plain' });
export function HookStudy({ rows }: { rows: Reading[] }) {
  const [network, channel] = useState<Network>('YouTube'),
    [hours, age] = useState(24),
    [goal, metric] = useState<Goal>('Views');
  const [matched, match] = useState(false),
    [labels, label] = useState<Record<string, string>>({});
  const [effort,log]=useState<Record<string,Effort>>({});
  const [origin,link]=useState('');
  const [topic, topicEdit] = useState(''),
    [detail, middle] = useState(''),
    [closing, end] = useState('');
  const [hooks, edit] = useState<string[]>([]),
    [index, select] = useState(-1);
  const [image, attach] = useState<{ bitmap: ImageBitmap; hash: string }>();
  const [ok, approve] = useState(false),
    [status, say] = useState(''),
    [busy, wait] = useState(false);
  const [records, remember] = useState<Receipt[]>([]);
  const [output, save] = useState<{ file: Blob; info: Receipt; url: string }>();
  const active = useRef<AbortController | null>(null);
  const guidance = suggestions(topic);
  const master: Master = {
    v: 1,
    topic: topic.trim(),
    detail: detail.trim(),
    closing: closing.trim(),
    network,
    goal,
    image: image?.hash ?? null,
  };
  const ready =
    master.topic &&
    master.detail &&
    master.closing &&
    distinct(hooks) &&
    !hooks.some((h) => /[\r\n]/.test(h));
  const [posts, write] = useState({ X: '', LinkedIn: '' });
  useEffect(
    () => () => {
      if (output) URL.revokeObjectURL(output.url);
    },
    [output],
  );
  useEffect(() => () => image?.bitmap.close(), [image]);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    label({});log({});link('');
    match(false);
  }, [rows]);
  function reset() {
    save(undefined);
    approve(false);
    say('');
    select(-1);
    write({ X: '', LinkedIn: '' });
  }
  function start(t: string, opening = '',originId='') {
    link(originId);
    reset();
    topicEdit(t);
    middle('');
    end('');
    attach(undefined);
    edit(opening ? [opening, ''] : []);
  }
  function pick(i: number) {
    reset();
    select(i);
    write(social(master, hooks[i].trim()));
  }
  async function photo(f: File) {
    if (active.current) return;
    reset();
    wait(true);
    const ac = new AbortController();
    active.current = ac;
    try {
      const bitmap = await picture(f);
      const hash = await fingerprint(new Uint8Array(await f.arrayBuffer()));
      if (ac.signal.aborted) {
        bitmap.close();
        return;
      }
      attach({ bitmap, hash });
      say('Photo added. Check the centre crop.');
    } catch {
      say(
        'Could not read that image. Choose a PNG or JPEG up to 6 MiB and 8 megapixels. Your previous choice is unchanged.',
      );
    } finally {
      active.current = null;
      wait(false);
    }
  }
  async function render() {
    if (active.current || !ok || !ready || index < 0) return;
    const ac = new AbortController();
    active.current = ac;
    wait(true);
    say('Preparing frames…');
    try {
      const canvas = document.createElement('canvas');
      const hook = hooks[index].trim();
      const file = await frames(
        canvas,
        version(master, hook),
        2600000,
        ac.signal,
        (n) => say('Rendering ' + letters[index] + ' · ' + n + '%'),
        image?.bitmap,
      );
      if (!file)
        throw Error(
          'This browser could not encode the comparison. Keep your script and use the main editor for a manual export.',
        );
      say('Checking playback and recording the revision…');
      await decoded(file);
      const info = await receipt(
        master,
        hook,
        await fingerprint(new Uint8Array(await file.arrayBuffer())),
        letters[index],
      );
      if (ac.signal.aborted) throw Error('Stopped.');
      save({ file, info, url: URL.createObjectURL(file) });
      remember((old) =>
        [
          ...old
            .filter(
              (r) => r.parent === info.parent && r.variant !== info.variant && r.slot !== info.slot,
            )
            .slice(-4),
          info,
        ].sort((a, b) => a.slot.localeCompare(b.slot)),
      );
      say('Ready. Play the final cut and save the record alongside it.');
    } catch (e) {
      say(
        ac.signal.aborted
          ? 'Stopped. No video downloaded.'
          : e instanceof Error
            ? e.message
            : 'Unable to export this opening.',
      );
    } finally {
      active.current = null;
      wait(false);
    }
  }
  async function load(files: File[]) {
    wait(true);
    say('Checking experiment records…');
    try {
      const loaded = await reopen(files);
      reset();
      remember(loaded);
      match(false);
      channel(loaded[0].master.network);
      metric(loaded[0].master.goal);
      say('Records reopened. Check that the post sheets cover the same account and format.');
    } catch {
      say('Choose up to five separate saved records from the same master. Nothing was replaced.');
    } finally {
      wait(false);
    }
  }
  const ranked = matched ? rank(rows, network, hours, goal) : [];
  const id = output?.info.revision.slice(0, 12);
  const prefix = 'Studio-' + letters[index] + '-' + id;
  return (
    <details className="hookLab">
      <summary>Test two openings · From topic to next post</summary>
      <p>
        Make a silent 12-second vertical comparison on this device. Try your own photo or use motion
        graphics. No account, AI calls or automatic posting.
      </p>
      <fieldset disabled={busy}>
        <legend>1 · Choose what to learn</legend>
        <div className="hookGrid">
          <label>
            Test platform
            <select
              value={network}
              onChange={(e) => {
                reset();
                channel(e.target.value as Network);
                match(false);
              }}
            >
              {destinations.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Measure
            <select
              value={goal}
              onChange={(e) => {
                reset();
                metric(e.target.value as Goal);
              }}
            >
              {goals.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            Post age
            <select value={hours} onChange={(e) => age(Number(e.target.value))}>
              {[24, 48, 72].map((n) => (
                <option key={n} value={n}>
                  {n} hours
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          Starting fresh? Enter a topic below. Returning? Load up to four Post checks sheets in the
          results panel above. Use the same native post link as your journal.
        </p>
        {!!rows.length && (
          <>
            <label>
              <input type="checkbox" checked={matched} onChange={(e) => match(e.target.checked)} />{' '}
              I selected posts from one account in the same short vertical format with comparable
              lengths.
            </label>
            {matched && (
              <>
                <p>
                  Eligible readings · {ranked.length}. Compare against at least three other posts.
                  Excludes missing, late, stale or repeated versions. Completion and click rates
                  require 100 views. A blank is unknown. Check visibility for any zero views.
                </p>
                {ranked.map(({ row, n, median, lift, value }) => (
                  <section key={row.id} className="hookCard">
                    <strong>
                      {row.channel} · {row.id} · {utc(row.observed!)}
                    </strong>
                    <p>
                      {value.toFixed(2)} {goal} at {hours}h · {n} other posts ·{' '}
                      {median === null
                        ? 'Too few peers'
                        : 'Median ' +
                          median.toFixed(2) +
                          ' · ' +
                          (lift === null
                            ? 'Zero baseline, lift unknown'
                            : lift.toFixed(2) + '× median')}
                    </p>
                    <label>
                      Topic for {row.id}
                      <input
                        maxLength={24}
                        value={labels[row.revision] ?? ''}
                        onChange={(e) => label({ ...labels, [row.revision]: e.target.value })}
                      />
                    </label>
                    <details>
                      <summary>Time, revisions and direct costs for this version</summary>
                      <p>Optional manual notes in this tab. Use the same total across all posts for this version. Leave unknowns blank. Exclude unconfirmed bills.</p>
                      {(['minutes','edits','cost'] as const).map(k=><label key={k}>
                        {{minutes:'Minutes including revisions',edits:'Revision count',cost:'Confirmed direct cost (£)'}[k]}
                        <input inputMode={k==='cost'?'decimal':'numeric'} maxLength={k==='cost'?8:4}
                          value={effort[row.revision]?.[k]??''} onChange={e=>{
                            const v=e.target.value;
                            log(old=>({...old,[row.revision]:{...(old[row.revision]??blank),[k]:v}}));
                          }}/>
                      </label>)}
                      <p>{nextCheck(effort[row.revision]??blank,value,goal,hours,lift)}</p>
                    </details>
                    <button
                      type="button"
                      disabled={!labels[row.revision]?.trim()}
                      onClick={() => start(labels[row.revision], '', row.revision + ':' + row.id)}
                    >
                      Use topic in brief
                    </button>
                  </section>
                ))}
                <p>
                  Ranked by observed lift against your other posts, excluding each candidate. An
                  unusual result is a lead to check. It cannot establish wider demand.
                </p>
              </>
            )}
          </>
        )}
        <h3>2 · Build one master</h3>
        <label>
          Experiment topic
          <input
            value={topic}
            maxLength={24}
            placeholder="e.g. Winter gardens"
            onChange={(e) => {
              reset();
              link(''); topicEdit(e.target.value);
            }}
          />
        </label>
        <button
          type="button"
          disabled={!guidance}
          onClick={() => {
            if (guidance) {
              reset();
              edit(guidance.hooks.slice(0, 2));
              if (!closing) end(guidance.closing);
            }
          }}
        >
          Suggest openings
        </button>
        {guidance && hooks.length > 0 && (
          <>
            <p>
              Open with a question or visible clue. {guidance.shot} Show your evidence next and
              finish with a reason to respond. Each scene lasts four seconds.
            </p>
            {ranked.filter(({row})=>origin===row.revision+':'+row.id).map(({row,value,lift})=>
            <p role="status" key={row.id}>Brief based on {row.channel} version {row.revision.slice(0,10)}. {nextCheck(effort[row.revision]??blank,value,goal,hours,lift)}</p>)}
          <label>
              Shared middle · one checked detail
              <input
                maxLength={54}
                value={detail}
                onChange={(e) => {
                  reset();
                  middle(e.target.value);
                }}
              />
            </label>
            <label>
              Shared ending
              <input
                maxLength={54}
                value={closing}
                onChange={(e) => {
                  reset();
                  end(e.target.value);
                }}
              />
            </label>
            <label>
              Optional shared photo
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void photo(f);
                }}
              />
            </label>
            {image && (
              <button
                type="button"
                onClick={() => {
                  reset();
                  attach(undefined);
                }}
              >
                Remove shared photo
              </button>
            )}
            <div className="hookGrid">
              {hooks.map((hook, i) => (
                <label key={i}>
                  Opening {letters[i]}
                  <textarea
                    rows={3}
                    maxLength={54}
                    value={hook}
                    onChange={(e) => {
                      reset();
                      edit(
                        hooks.map((h, j) => (i === j ? e.target.value.replace(/[\r\n]/g, ' ') : h)),
                      );
                    }}
                  />
                  {guidance.reasons[i] ?? 'Try another approach using the same evidence.'}
                </label>
              ))}
            </div>
            {hooks.length === 2 && (
              <p>
                Third idea · {guidance.hooks[2]} {guidance.reasons[2]}
              </p>
            )}
            {hooks.length < 5 && (
              <button
                type="button"
                onClick={() => {
                  reset();
                  edit([...hooks, guidance.hooks[hooks.length] ?? '']);
                }}
              >
                Add opening {letters[hooks.length]}
              </button>
            )}
            {hooks.length > 2 && (
              <button
                type="button"
                onClick={() => {
                  reset();
                  edit(hooks.slice(0, -1));
                }}
              >
                Remove last opening
              </button>
            )}
            {!ready ? (
              <p>Complete the shared scenes and give each opening distinct wording.</p>
            ) : (
              <>
                <h3>3 · Review and choose</h3>
                <Compare master={master} hooks={hooks} photo={image?.bitmap} />
                {hooks.map((_, i) => (
                  <button type="button" key={i} aria-pressed={index === i} onClick={() => pick(i)}>
                    Choose {letters[i]}
                  </button>
                ))}
                {index >= 0 && (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        checked={ok}
                        onChange={(e) => approve(e.target.checked)}
                      />{' '}
                      I checked the shared master, facts, image rights and legibility of this
                      opening.
                    </label>
                    <button
                      className="primary"
                      type="button"
                      disabled={!ok || !!output}
                      onClick={render}
                    >
                      Render {letters[index]}
                    </button>
                    <label>
                      X draft
                      <textarea
                        rows={4}
                        value={posts.X}
                        onChange={(e) => write({ ...posts, X: e.target.value })}
                      />
                    </label>
                    <label>
                      LinkedIn draft
                      <textarea
                        rows={5}
                        value={posts.LinkedIn}
                        onChange={(e) => write({ ...posts, LinkedIn: e.target.value })}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        download(
                          asText('X\n' + posts.X + '\n\nLinkedIn\n' + posts.LinkedIn),
                          'Review-before-posting.txt',
                        )
                      }
                    >
                      Save text drafts
                    </button>
                  </>
                )}
              </>
            )}
          </>
        )}
      </fieldset>
      <p role="status">{status}</p>
      {busy && active.current && (
        <button type="button" onClick={() => active.current?.abort()}>
          Cancel processing
        </button>
      )}
      {output && (
        <section className="hookCard">
          <video
            controls
            playsInline
            src={output.url}
            aria-label="Chosen silent cut with visible captions"
          />
          <p>
            Master {output.info.parent.slice(0, 10)} · Opening {output.info.variant.slice(0, 10)} ·
            Video {id}
          </p>
          <button type="button" onClick={() => download(output.file, prefix + '.mp4')}>
            Save chosen video
          </button>
          <button
            type="button"
            onClick={() =>
              download(
                new Blob([JSON.stringify(output.info)], { type: 'application/json' }),
                prefix + '.json',
              )
            }
          >
            Save experiment record
          </button>
          <button
            type="button"
            onClick={() =>
              download(
                asText(manualLog(output.info.revision, [network])),
                prefix + '-Post checks.csv',
              )
            }
          >
            Save checks sheet
          </button>
          <p>
            Save all three files before choosing another cut. The private record contains the script
            and IDs, excluding photo bytes. Enter the native link from your journal on the matching
            checks sheet.
          </p>
        </section>
      )}
      <fieldset disabled={busy}>
        <legend>4 · Learn from the result</legend>
        <label>
          Reopen private experiment records
          <input
            type="file"
            multiple
            accept=".json"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              if (files.length) void load(files);
            }}
          />
        </label>
        {!!records.length && (
          <>
            <p>
              {records[0].master.topic} · {records[0].master.network} · {records[0].master.goal} ·{' '}
              {hours}h
            </p>
            <p>
              {matched && records[0].master.network === network && records[0].master.goal === goal
                ? compare(records, rows, hours)
                : 'Load matching sheets above and confirm comparable posts for this platform and goal.'}
            </p>
            {records.map((r) => (
              <div className="hookCard" key={r.variant}>
                <strong>
                  {r.slot} · {r.opening}
                </strong>
                <p>
                  Video {r.revision.slice(0, 12)} · Variant {r.variant.slice(0, 10)}
                </p>
                {rows
                  .filter(
                    (row) =>
                      row.channel === r.master.network &&
                      row.revision === r.revision &&
                      row.hours === hours,
                  )
                  .map((row) => (
                    <p key={row.id}>
                      Match in Journal · {row.channel} · {row.id} · posted {utc(row.posted)} ·{' '}
                      {row.state}
                    </p>
                  ))}
                <button
                  type="button"
                  onClick={() => {
                    start(r.master.topic, r.opening);
                    say(
                      'Opening carried forward. Edit the topic, verify one new fact and write a different ending.',
                    );
                  }}
                >
                  Build on {r.slot}
                </button>
              </div>
            ))}
          </>
        )}
        <button
          type="button"
          onClick={() => {
            start('');
            remember([]);
            match(false);
            label({});log({});link('');
          }}
        >
          Clear experiment
        </button>
      </fieldset>
    </details>
  );
}
