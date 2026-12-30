'use client';
import FilmProgress,{type StatusUpdate} from './pilot/FilmProgress';
import { useEffect, useState, useRef } from 'react';

export const briefs = {
  canal: 'Hidden Britain · Why did horses walk beside canal boats?',
  car: 'Buying a car · What if the mileage drops from 52,000 to 41,000?',
  wind: 'Wind power · How do spinning blades make electricity?',
};
export type FilmStatus = {
  requestVersion?: string;
  requestAgeMinutes?: number | null;
  replacement?: boolean;
  state: 'eligible' | 'queued' | 'working' | 'ready' | 'held' | 'withdrawn';
  subject: keyof typeof briefs | 'original' | null;
  idea: string | null;
  credits: string | null;
  digest: string | null;
  bytes: number | null;
  reads: number;
};
export default function TeamFilm({
  compact = false,
  pauseStatus=false, statusUpdate,
  film,
  actor,
  act,
}: {
  compact?: boolean;
  pauseStatus?:boolean;statusUpdate?:StatusUpdate;
  film: FilmStatus;
  actor: string;
  act: (op: string, subject?: string, idea?: string) => void;
}) {
  const [reviewing, review]=useState(false);
  const step=useRef<HTMLHeadingElement>(null);
  function go(next:boolean){
    review(next);
    approve(false);
    requestAnimationFrame(()=>{step.current?.focus({preventScroll:true});step.current?.scrollIntoView({block:'start'})});
  }
  const [original, custom] = useState(false),
    [idea, write] = useState('');
  const [subject, choose] = useState('canal'),
    [ok, approve] = useState(false),
    [progress, note] = useState(''),
    [busy, wait] = useState(false);
  const [removing,setRemoving] = useState(false);
  const [changed,setChanged] = useState(false);
  const [preview, show] = useState('');
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => () => active.current?.abort(), []);
  async function load() {
    if (!film.bytes || !film.digest || busy || film.state !== 'ready') return;
    const controller = new AbortController();
    active.current = controller;
    wait(true);
    try {
      const data = new Uint8Array(film.bytes);
      for (let offset = 0; offset < data.length; offset += 1048576) {
        note('Opening your film · ' + Math.floor((100 * offset) / data.length) + '%');
        const res = await fetch('/api/creator', {
          method: 'POST',
          redirect: 'error',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25000)]),
          body: JSON.stringify({
            op: 'filmPart',
            part: offset / 1048576,
            digest: film.digest,
            actor,
          }),
        });
        if (!res.ok) throw Error();
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length !== Math.min(1048576, data.length - offset)) throw Error();
        data.set(bytes, offset);
      }
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('');
      if (hash !== film.digest || controller.signal.aborted) throw Error();
      show(URL.createObjectURL(new Blob([data], { type: 'video/mp4' })));
      note('Verified. Save a copy before signing out.');
    } catch {
      note(
        'Could not open the whole film. Check your session and remaining downloads before trying again.',
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section
      aria-label="AI production team"
      style={{
        overflowWrap: 'anywhere',
        border: '1px solid #a1afcb',
        borderRadius: 16,
        padding: 16,
        marginBlock: 16,
      }}
    >
      {compact && film.state!=='eligible'?<FilmProgress actor={actor} film={film} pause={pauseStatus||busy||removing} update={statusUpdate}/>:compact ? <h3 tabIndex={-1} ref={step}>{film.state==='eligible' ? reviewing?'3 of 3 · Check your request':'2 of 3 · Choose your idea':'Film status'}</h3> : <>
      <h3>AI production team</h3>
      <ol className="productionSteps" aria-label="Latest private production status">
        <li aria-current={film.state === 'eligible' ? 'step' : undefined}>01　Brief</li>
        <li aria-current={film.state === 'queued' ? 'step' : undefined}>02　Queue</li>
        <li aria-current={film.state === 'working' ? 'step' : undefined}>03　Make &amp; review</li>
        <li aria-current={film.state === 'ready' ? 'step' : undefined}>04　Private film</li>
      </ol>
      </>}
      {!compact && film.subject && <p>{film.subject === 'original' ? film.idea : briefs[film.subject]}</p>}
      {film.state === 'eligible' && (
        <>
          {(!compact || !reviewing) && <div className="briefCard">
          <p>
            The team writes the script, selects real footage and adds a British AI voice and
            captions. Your editor text and files stay out of this request.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              aria-pressed={!original}
              onClick={() => {
                custom(false);
                if (ok) setChanged(true); approve(false);
              }}
            >
              Try an example
            </button>
            <button
              aria-pressed={original}
              onClick={() => {
                custom(true);
                if (ok) setChanged(true); approve(false);
              }}
            >
              Create your own video
            </button>
          </div>
          {original ? (
            <>
              {compact && <p>Choose a fact we can show. No private details, links or coffee demos.</p>}
              <label>
                Your idea
                <textarea
                  style={{ width: '100%', minHeight: 96 }}
                  value={idea}
                  maxLength={300}
                  placeholder="What should your viewer learn and why?"
                  onChange={(e) => {
                    write(e.target.value);
                    if (ok) setChanged(true); approve(false);
                  }}
                />
              </label>
              {compact && <small style={{display:'block'}}>{idea.trim().length}/300 · Minimum 12</small>}
              {!compact && <p>
                {idea.trim().length} / 300 characters. Use at least 12. Pick a factual topic that
                real footage can show. Coffee demonstrations are on hold. Leave out personal or
                confidential details and links. We check the facts and sources before production. If
                the idea cannot be verified or filmed, we hold it.
              </p>}
            </>
          ) : (
            <>
              <label>
                Choose your film
                <select
                  value={subject}
                  onChange={(e) => {
                    choose(e.target.value);
                    if (ok) setChanged(true); approve(false);
                  }}
                  style={{ maxWidth: '100%' }}
                >
                  {Object.entries(briefs).map(([id, title]) => (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  ))}
                </select>
              </label>
              <p>{briefs[subject as keyof typeof briefs]}</p>
            </>
          )}
          {compact && <button className="primary" type="button" disabled={original && idea.trim().length<12} onClick={()=>go(true)}>Review my request</button>}
          </div>}
          {(!compact || reviewing) && <>
          {compact && <>
            <p><strong>{original?'Your idea':'Your example'}</strong><br/>{original?idea.trim():briefs[subject as keyof typeof briefs]}</p>
            <p>We check the facts and sources. If we cannot verify or film the idea, it stays on hold.</p>
            <button type="button" onClick={()=>go(false)}>Back to my idea</button>
          </>}
          <p>
            {film.replacement
              ? 'Your first production failed. You can request one replacement within the remaining pilot budget. Review your new request and consent again.'
              : 'One pilot film per invited account. Your allowance is reserved until delivery. A verified production failure may qualify for one replacement.'}
            {' '}Processing starts when an operator picks it up. Quality checks may hold a film.
            Nothing is posted.
          </p>
          {changed && !ok && <p role="status">Changing the brief clears your consent. Review the new request and agree again before submitting.</p>}
          <label>
            <input type="checkbox" checked={ok} onChange={(e) => approve(e.target.checked)} /> I
            agree to MPDEE processing this {original ? 'idea' : 'sample'} with OpenAI and Pixabay
            and to an AI operator reading my request, checking the facts, starting production,
            reviewing the film and delivering it privately without a human review. I understand that
            AI can make mistakes and I must check the film before sharing.{' '}
            <a href="/create/privacy" target="_blank" rel="noreferrer">
              How this works
            </a>
          </label>
          <button
            className="primary"
            disabled={!ok || (original && idea.trim().length < 12)}
            onClick={() =>
              act('film', original ? 'original' : subject, original ? idea.trim() : undefined)
            }
          >
            Request my AI film
          </button></>}
        </>
      )}
      {!compact && film.state === 'queued' && (
        <p>
          Request received. Waiting for{' '}
          {film.subject === 'original' ? 'a fact review' : 'the next production session'}. You can
          close this page and return later.
        </p>
      )}
      {!compact && film.state === 'working' && (
        <p>Production or review is underway. Your film will appear here if it passes.</p>
      )}
      {!compact && film.state === 'held' && (
        <p>
          Production is on hold. The team could not confirm a finished film. No need to submit
          again. Check film status here later. If you need help, open Privacy and contact Studio.
        </p>
      )}
      {!compact && film.state === 'withdrawn' && <p>Request removed. Your pilot request is closed.</p>}
      {film.state === 'ready' && (
        <>
          <p>
            Private review copy · AI narration and illustrative stock footage. Check the facts and
            rights before sharing. This film is separate from your editable projects.
          </p>
          <p style={{ overflowWrap: 'anywhere' }}>Sources and credits · {film.credits}</p>
          {preview ? (
            <>
              <video
                controls
                playsInline
                src={preview}
                aria-label="Your captioned AI film"
                style={{ width: '100%', maxHeight: '60vh' }}
              />
              <a href={preview} download="studio-film.mp4">
                Download MP4
              </a>
            </>
          ) : (
            <button
              className={compact?'openFilm':undefined}
              disabled={busy || film.reads + Math.ceil((film.bytes || 0) / 1048576) > 96}
              onClick={load}
            >
              Open private film
            </button>
          )}
          <p role="status">{progress}</p>
          <p>
            Up to{' '}
            {Math.floor((96 - film.reads) / Math.max(1, Math.ceil((film.bytes || 0) / 1048576)))}{' '}
            more full loads at last refresh. Interrupted loads count towards this limit.
          </p>
        </>
      )}
      {compact&&film.subject&&film.state!=='withdrawn'&&film.state!=='eligible'&&<details className="filmBrief"><summary>Your request</summary>
        <p>{film.subject==='original'?film.idea:briefs[film.subject]}</p></details>}
      {film.state !== 'withdrawn' && (!compact || film.state !== 'eligible') && (
        <button disabled={busy} onClick={() => act('read')}>
          {compact?'Check now':'Refresh film status'}
        </button>
      )}
      {film.state !== 'eligible' && film.state !== 'withdrawn' && (
        <div style={{marginTop:24, borderTop:'1px solid #919bb2',paddingTop:16}}>
          {!removing ? <button type="button" disabled={busy} onClick={() => setRemoving(true)}>Remove request and film</button> :
            <div role="group" aria-label="Confirm permanent removal" onKeyDown={(e)=>{if(e.key==='Escape')setRemoving(false)}}>
              <p>Permanently remove the request and any online film? Work already started may finish privately. This does not restore your pilot request. Downloaded copies stay on your device.</p>
              <button autoFocus type="button" onClick={()=>setRemoving(false)}>Keep my request</button>
              <button type="button" disabled={busy} onClick={()=>{setRemoving(false);act('withdrawFilm')}}>Permanently remove</button>
            </div>}
        </div>
      )}
    </section>
  );
}
