'use client';
import {seed,handoffKey} from './story/seed';
import Examples from './Examples';
import { topics } from './topics';
import { sample, Starter } from './Starter';
import { voiceReview, reviewTiming } from './voiceReview';
import { cuts, sceneAt, sceneSeek } from './direction';
import GuidedCreator from './GuidedCreator';
import { frames } from './frames';
import dynamic from 'next/dynamic';
import { branded } from './brand';
const TwoShots = dynamic(() => import('./TwoShots'), { ssr: false });
const Business = dynamic(() => import('./Business'));
import { PostReview } from './PostReview';
import Planner from './Planner';
import { candidates, makeRecorder, container } from './recording';
import Brief from './Brief';
import { modes } from './motion';
import Library from './Library';
import type { Take } from './device';
import Cloud from './Cloud';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  initial,
  formats,
  draw,
  download,
  cues,
  inspectFile,
  unlock,
  destinations,
  storyboard,
  Project,
  Network,
} from './local';
type Vault = Awaited<ReturnType<typeof unlock>>;
type GuidedSnapshot = Pick<Project, 'start' | 'end' | 'title' | 'idea' | 'kind' | 'style' | 'ratio' | 'words' | 'notes'>;
export default function Editor({
  starter = false,
  business = false,
}: {
  starter?: boolean;
  business?: boolean;
}) {
  const [building, build] = useState(business);
  const [planningOnly, setPlanningOnly] = useState(starter);
  const focusApplied=useRef(false);
  useEffect(()=>{
    if (!focusApplied.current || planningOnly) return;
    const preview=document.getElementById('brandExport');
    if (!preview) return;
    focusApplied.current=false;
    preview.tabIndex=-1;
    preview.focus({preventScroll:true});
    preview.scrollIntoView?.({block:'start',behavior:'instant'});
  });
  const [guided, guide] = useState(starter);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!starter && location.hash === '#sourceHeading') {
      const source=document.getElementById('sourceHeading');
      source?.focus();
      source?.scrollIntoView?.({block:'start'});
    }
    if (starter && !location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [starter]);
  function advance(upload: boolean) {
    guide(false);
    say(
      upload
        ? 'Confirm your rights, then choose a file. Your captions are still here.'
        : 'Your edits are here. Save a draft above the preview or prepare your post below the editing tools.',
    );
    requestAnimationFrame(() => {
      const target = upload ? document.getElementById('sourceHeading') : heading.current;
      target?.focus();
      target?.scrollIntoView({ block: 'start' });
    });
  }
  const [support, detect] = useState<string | null>(null);
  const audioGraph = useRef<{ ctx: AudioContext; node: MediaElementAudioSourceNode } | null>(null);
  const [voice, attach] = useState<File | null>(null);
  const [audioCheck, setAudioCheck] = useState<{
    file: File; summary?: ReturnType<typeof voiceReview>
  } | null>(null);
  const [allowTrim, setAllowTrim] = useState(false);
  useEffect(() => {
    setAudioCheck(null);
    if (!voice) return;
    let active = true;
    async function inspect(file: File) {
      try {
        const data = await file.arrayBuffer();
        if (!active) return;
        const decoded = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(data);
        if (active) setAudioCheck({ file, summary: voiceReview(decoded) });
      } catch {
        if (active) setAudioCheck({ file });
      }
    }
    void inspect(voice);
    return () => { active=false; };
  }, [voice]);
  const [briefKey, resetBrief] = useState(0);
  const [guidedUndo, setGuidedUndo] = useState<GuidedSnapshot | null>(null);
  const [compact, compress] = useState(false);
  const [shareClip, share] = useState<File | null>(null);
  const [rendered, keep] = useState<{ key: string; file: File } | null>(null);
  const [online, setOnline] = useState('');
  const [deviceBusy, working] = useState(false),
    [clip, rememberClip] = useState<File>(),
    [still, showStill] = useState<{ file: File; bitmap: ImageBitmap }>();
  useEffect(() => () => still?.bitmap.close(), [still]);
  const [p, set] = useState(starter ? sample : initial),
    [vault, store] = useState<Vault | null>(null),
    [status, say] = useState(starter ? '' : 'Try the sample or start a new draft.'),
    [busy, work] = useState(false),
    [pct, progress] = useState(0),
    [rights, confirmRights] = useState(false),
    [duration, limit] = useState(0),
    [time, seek] = useState(0),
    [loading, load] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    player = useRef<HTMLVideoElement>(null),
    file = useRef<HTMLInputElement>(null),
    controller = useRef<AbortController | null>(null),
    last = useRef(0),
    saving = useRef(false),
    generation = useRef(0);
  const patch = (changes: Partial<Project>) => {
    if (changes.words || changes.idea !== undefined || changes.title !== undefined) confirmRights(false);
    set((old) => ({ ...old, ...changes }));
  };
  useEffect(() => {
    const audio = !!voice || p.source;
    const canRoute =
      !p.source ||
      typeof (player.current as (HTMLVideoElement & { captureStream?: unknown }) | null)
        ?.captureStream === 'function' ||
      typeof AudioContext !== 'undefined';
    detect(
      (voice && typeof AudioContext === 'undefined') || !canRoute ? '' : candidates(audio)[0] || '',
    );
  }, [voice, p.source]);
  const renderKey = JSON.stringify([
    p.title,
    p.idea,
    p.kind,
    p.colour,
    p.secondary,
    p.style,
    p.words,
    p.ratio,
    p.fit,
    p.start,
    p.end,
    p.source,
    compact,
  ]);
  useEffect(() => {
    share(null);
    keep(null);
  }, [renderKey, rights, voice, still]);
  const length = p.end - p.start;
  const summary = audioCheck?.file === voice ? audioCheck?.summary : undefined;
  const timing = summary ? reviewTiming(summary,length) : null;
  useEffect(() => { setAllowTrim(false); }, [voice,length]);
  const valid =
    (p.style !== 'Brand photos' || !!still) &&
    Number.isFinite(length) &&
    p.start >= 0 &&
    length >= 1 &&
    length <= 60 &&
    (!p.source || (!!duration && p.end <= duration + 0.001));
  const error = (e: unknown) => say(e instanceof Error ? e.message : 'Please retry.');
  const timedClip = useRef<File | null>(null);
  function clear() {
    timedClip.current = null;
    controller.current?.abort();
    if (canvas.current)
      canvas.current.getContext('2d')?.clearRect(0, 0, canvas.current.width, canvas.current.height);
    rememberClip(undefined);
    showStill(undefined);
    share(null);
    keep(null);
    resetBrief((k) => k + 1);
    attach(null);
    generation.current++;
    const v = player.current;
    if (v) {
      URL.revokeObjectURL(v.src);
      v.removeAttribute('src');
      v.load();
    }
    if (file.current) file.current.value = '';
    limit(0);
    seek(0);
    load(false);
  }
  function open(project: Project) {
    clear();
    set(project);
    setGuidedUndo(null);
    confirmRights(false);
    say(
      project.source
        ? 'Restore your device copy or reselect the clip and check your trim.'
        : 'Draft ready.',
    );
  }
  function lock() {
    controller.current?.abort();
    store(null);
    open(initial());
    say('Workspace locked. Unsaved changes cleared.');
  }
  useEffect(() => {
    const touch = () => {
      last.current = Date.now();
    };
    touch();
    const id = setInterval(() => {
      if (vault && Date.now() - last.current >= 900000) lock();
    }, 5000);
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    return () => {
      clearInterval(id);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vault]);
  useEffect(
    () => () => {
      controller.current?.abort();
      void audioGraph.current?.ctx.close();
      audioGraph.current = null;
      generation.current++;
      if (player.current) URL.revokeObjectURL(player.current.src);
    },
    [],
  );
  useEffect(() => {
    if (!busy && valid && canvas.current) {
      const v = player.current;
      if (v && duration) v.currentTime = Math.min(p.start + time, p.end - 0.01);
      draw(canvas.current, p, Math.min(length, time), duration && v ? v : undefined, still?.bitmap);
    }
  }, [busy, p, time, duration, length, valid, still]);
  async function restore({ draft, assets }: Take) {
    confirmRights(false);
    const token = generation.current;
    const bitmap = assets.image
      ? await (await import('./device')).picture(assets.image)
      : undefined;
    if (token !== generation.current) {
      bitmap?.close();
      return;
    }
    if (assets.video) {
      await select(assets.video, draft);
      return;
    }
    clear();
    set(draft);
    if (bitmap && assets.image) showStill({ file: assets.image, bitmap });
    attach(assets.voice || null);
    say('Editable copy opened.');
  }
  async function select(f: File, restored?: Project, mixed = false) {
    const prev = p.source && !duration;
    clear();
    const token = generation.current;
    load(true);
    try {
      await inspectFile(f);
      if (token !== generation.current) return;
      const v = player.current!;
      v.src = URL.createObjectURL(f);
      await new Promise<void>((resolve, reject) => {
        const end = setTimeout(() => reject(Error('Video load timed out.')), 10000);
        v.onloadeddata = () => {
          clearTimeout(end);
          resolve();
        };
        v.onerror = () => {
          clearTimeout(end);
          reject(Error('This browser cannot decode the clip.'));
        };
      });
      if (token !== generation.current) return;
      if (
        !Number.isFinite(v.duration) ||
        v.duration < 1 ||
        v.duration > 60.05 ||
        !v.videoWidth ||
        !v.videoHeight ||
        v.videoWidth * v.videoHeight > 2073600
      )
        throw Error('Choose a 1–60 second video up to 1080p with a readable duration.');
      const d = Math.min(60, Math.floor(v.duration * 100) / 100);
      if((mixed||restored)&&v.videoWidth===720&&v.videoHeight===1280&&d<=9&&typeof VideoEncoder!=='undefined'){
        const {eligible}=await import('./timed')
        const useClock=await eligible(f)
        if(token!==generation.current)return
        if(useClock)timedClip.current=f
      }
      limit(d);
      rememberClip(f);
      if(mixed){
        set({...initial(),title:'My two shots',idea:'',words:['','',''],source:true,start:0,end:d})
        return
      }
      if (restored) {
        set(restored);
        say('Restored clip and trim. Confirm rights for the restored media before exporting.');
        return;
      }
      patch({
        source: true,
        ...(prev && p.end <= d ? {} : { start: 0, end: d }),
        ...(!prev && !branded(p) ? { words: ['', '', ''] } : {}),
      });
      say('Video ready. Edit your trim and add up to three caption blocks.');
    } catch (e) {
      if (token === generation.current) {
        clear();
        patch({ source: false });
        if (restored || mixed) throw e;
        error(e);
      }
    } finally {
      if (token === generation.current) load(false);
    }
  }
  async function save(next: Project[] | null) {
    if (!vault || saving.current) return;
    saving.current = true;
    try {
      await vault.write(next);
      if (next === null) {
        lock();
        say('Local workspace deleted.');
        return;
      }
      store({ ...vault, projects: next });
      say('Saved locally. This text workspace excludes media.');
    } catch (e) {
      error(e);
    } finally {
      saving.current = false;
    }
  }
  async function play(record: boolean) {
    if (controller.current || !valid || loading) return;
    if (record && voice && !p.source && timing?.cutsSpeech && !allowTrim) {
      say('Your ending would be cut off. Choose Fit video to recording or confirm the trim under Source.');
      return;
    }
    const ac = new AbortController();
    controller.current = ac;
    if (guided) canvas.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    work(true);
    progress(0);
    say(record ? 'Exporting in real time. Keep this tab visible.' : 'Playing preview.');
    const v = player.current!,
      c = canvas.current!;
    let limitHit = false;
    let stream: MediaStream | undefined;
    let sink: MediaStreamAudioDestinationNode | undefined;
    let context: AudioContext | undefined, track: AudioBufferSourceNode | undefined;
    let recorder: MediaRecorder | undefined, source: MediaStream | undefined;
    const bitrate = compact
      ? Math.min(2600000, Math.max(290000, Math.floor(23000000 / length - 140000)))
      : 3400000;
    const deliver = async (blob: Blob) => {
      if (!blob.size || ac.signal.aborted) throw Error('No recording produced. Please retry.');
      const ext = await container(blob);
      if (ac.signal.aborted) throw Error('Cancelled.');

      const file = new File([blob], (p.title.normalize('NFKD').toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,64)||'studio') + '-' + p.network.toLowerCase() + '.' + ext, {
        type: ext === 'mp4' ? 'video/mp4' : 'video/webm',
      });
      download(file, file.name);
      keep({ key: renderKey, file });
      if (navigator.canShare?.({ files: [file] })) share(file);
      patch({
        history: [
          new Date().toLocaleString('en-GB') + ' · ' + p.network + ' · ' + p.ratio + ' · ' + ext,
          ...p.history,
        ].slice(0, 10),
      });
      say(
        (ext === 'webm'
          ? 'WebM download requested. Check app support. Renaming it will not convert it to MP4.'
          : p.source || voice ? 'MP4 download requested. Review playback before sharing.' : 'Silent MP4 download requested. Check the picture and captions before sharing.') +
          ' ' +
          formats[p.ratio].join(' × ') +
          ' · ' +
          (file.size / 1048576).toFixed(1) +
          ' MiB.',
      );
    };
    const stop = () => {
      if (document.hidden) ac.abort();
    };
    document.addEventListener('visibilitychange', stop);
    try {
      if (record) {
        if (p.source && clip && timedClip.current === clip && !branded(p)) {
          share(null);
          keep(null);
          say('Rendering on this device. Keep this tab open.');
          const {phoneMovie}=await import('./phoneEncode');
          const result=await phoneMovie(clip,p,bitrate,ac.signal,progress);
          if(ac.signal.aborted||document.hidden)throw Error('Stopped. No video downloaded.');
          say('Checking picture and sound before saving…');
          const {checkPhoneMovie}=await import('./phoneCheck');
          await checkPhoneMovie(clip,result,p,ac.signal);
          if(ac.signal.aborted||document.hidden)throw Error('Stopped. No video downloaded.');
          await deliver(result);return;
        }
        if (!candidates(!!voice || p.source).length)
          throw Error(
            'Recording is unavailable. Try another browser or download your project and captions.',
          );
        share(null);
        keep(null);
        if (!p.source && !voice && (!still || branded(p)) && support?.startsWith('video/mp4')) {
          say('Rendering frames. Keep this tab visible.');
          const mp4 = await frames(c, p, bitrate, ac.signal, progress, still?.bitmap);
          if (ac.signal.aborted || document.hidden) throw Error('Stopped. No video downloaded.');
          if (mp4) {
            await deliver(mp4);
            return;
          }
          progress(0);
          say('Using real-time recording instead. Keep this tab visible.');
        }
        stream = new MediaStream();
      }
      if (p.source && audioGraph.current) await audioGraph.current.ctx.resume();
      if (p.source && record && !('captureStream' in v && typeof v.captureStream === 'function')) {
        if (!audioGraph.current) {
          const ctx = new AudioContext();
          try {
            const node = ctx.createMediaElementSource(v);
            node.connect(ctx.destination);
            audioGraph.current = { ctx, node };
          } catch (e) {
            void ctx.close();
            throw e;
          }
        }
        const graph = audioGraph.current;
        await graph.ctx.resume();
        if (graph.ctx.state !== 'running')
          throw Error('Audio is paused. Enable media playback and try again.');
        sink = graph.ctx.createMediaStreamDestination();
        graph.node.connect(sink);
        stream!.addTrack(sink.stream.getAudioTracks()[0]);
      }
      if (voice && !p.source && rights) {
        if (typeof AudioContext === 'undefined')
          throw Error('Audio playback unavailable. Remove the recording or use another browser.');
        context = new AudioContext();
        await context.resume();
        const audio = await context.decodeAudioData(await voice.arrayBuffer());
        if (audio.duration > 60 || audio.numberOfChannels > 2)
          throw Error('Choose up to 60 seconds of mono or stereo audio.');
        if (ac.signal.aborted) throw Error('Cancelled.');
        if (record && !allowTrim && reviewTiming(voiceReview(audio),length).cutsSpeech)
          throw Error('Review the recording length under Source before exporting.');
        track = context.createBufferSource();
        track.buffer = audio;
        if (record) {
          const out = context.createMediaStreamDestination();
          track.connect(out);
          stream!.addTrack(out.stream.getAudioTracks()[0]);
        } else track.connect(context.destination);
      }
      const chunks: Blob[] = [];
      let bytes = 0;
      if (p.source) {
        v.currentTime = p.start;
        if (v.seeking)
          await new Promise<void>((ok, fail) => {
            const timer = setTimeout(() => fail(Error('Could not seek.')), 5000);
            v.onseeked = () => {
              clearTimeout(timer);
              ok();
            };
          });
      }
      if (ac.signal.aborted) throw Error('Cancelled.');
      draw(c, p, 0, p.source ? v : undefined, still?.bitmap);
      let done: Promise<void> | undefined;
      if (record) {
        const capture = stream!;
        c.captureStream(30)
          .getTracks()
          .forEach((t) => capture.addTrack(t));
        if (p.source && !sink) {
          const cap = (v as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream;
          if (!cap) throw Error('This browser cannot capture clip audio. Try Chrome on desktop.');
          source = cap.call(v);
          source.getAudioTracks().forEach((t) => capture.addTrack(t));
        }
        recorder = makeRecorder(capture, bitrate);
        const r = recorder;
        done = new Promise<void>((ok) => {
          r.onstop = () => ok();
        });
        r.ondataavailable = (e) => {
          bytes += e.data.size;
          if (bytes > 32 * 1048576) {
            limitHit = true;
            ac.abort();
            return;
          }
          if (e.data.size) chunks.push(e.data);
        };
        r.onerror = () => ac.abort();
        if (p.source) await v.play();
        r.start(500);
      }
      if (p.source && !record) await v.play();
      if (ac.signal.aborted) throw Error('Stopped. No video downloaded.');
      track?.start();
      const start = performance.now();
      await new Promise<void>((ok, fail) => {
        const timer = setTimeout(
          () => {
            cancelAnimationFrame(frame);
            fail(Error('Preview stalled. Check the clip and retry.'));
          },
          (length + 6) * 1000,
        );
        let frame = 0;
        ac.signal.onabort = () => {
          cancelAnimationFrame(frame);
          clearTimeout(timer);
          fail(Error('Stopped. No video downloaded.'));
        };
        const step = () => {
          const t = p.source ? v.currentTime - p.start : (performance.now() - start) / 1000;
          if (ac.signal.aborted) return ac.signal.onabort?.call(ac.signal, new Event('abort'));
          draw(c, p, t, p.source ? v : undefined, still?.bitmap);
          progress(Math.min(100, Math.round((100 * t) / length)));
          if (t >= length || (p.source && v.ended)) {
            clearTimeout(timer);
            ok();
          } else frame = requestAnimationFrame(step);
        };
        step();
      });
      v.pause();
      if (recorder) {
        recorder.stop();
        await Promise.race([
          done,
          new Promise<never>((_, fail) =>
            setTimeout(
              () => fail(Error('Recorder did not finish. Shorten the clip and try again.')),
              8000,
            ),
          ),
        ]);
        const blob = new Blob(chunks, { type: recorder.mimeType });
        await deliver(blob);
      } else say('Preview complete.');
    } catch (e) {
      if (limitHit) say('Recording stopped at 32 MiB. Trim the clip or select smaller export.');
      else error(e);
    } finally {
      v.pause();
      track?.disconnect();
      void context?.close();
      if (recorder?.state === 'recording') recorder.stop();
      if (sink) audioGraph.current?.node.disconnect(sink);
      [...(stream?.getTracks() || []), ...(source?.getTracks() || [])].forEach((t) => t.stop());
      document.removeEventListener('visibilitychange', stop);
      controller.current = null;
      work(false);
      seek(0);
    }
  }
  const needsScenes = [p.title, ...p.words].some((w) => !w.trim());
  const incomplete = guided && needsScenes;
  if (building)
    return (
      <Business
        start={({ draft, reel }) => {
          set(draft);
          showStill(reel);
          confirmRights(true);
          build(false);
          say(
            'Your three scenes and four posts are ready. Preview, export the video, then download your pack below.',
          );
          requestAnimationFrame(() => {
            heading.current?.focus();
            heading.current?.scrollIntoView({ block: 'start' });
          });
        }}
      />
    );
  const done = rights && rendered?.key === renderKey;
  return (
    <main className={guided ? 'maker firstRun' : 'maker'}>
      <header>
        <Link href="/">
          MPDEE <strong>Studio</strong>
        </Link>
        <span>Free beta · Made on your device</span>
        <a href="#privacy">Privacy &amp; help</a>
      </header>
      <h1 tabIndex={-1} ref={heading}>
        {guided ? 'Make your first video' : 'Make a short video'}
      </h1>
      <a className="pilotDoor" href="/create/pilot" target="_blank" rel="noopener noreferrer">
        <strong>Have an invitation?</strong> Enter your code or sign in with a passkey for a private AI film ↗
        <small>Opens in a new tab</small>
      </a>
      {!guided && <p>{!guided && <><Link href="/create/first">Start with a guided idea</Link> · </>}<a href="/create/story" target="_blank" rel="noopener noreferrer">Make a longer story with timed captions and narration (new tab)</a></p>}
      {guided ? (
        <p className="firstIntro">
          Guest · Free, silent video with illustrations. No sign-in. Download to keep it.
        </p>
      ) : (
        <>
          <p role="status">{status}</p>
          {branded(p) ? (
            <p>
              Photos stay on this device. Save an editable archive to keep your crops. Online drafts
              save text only. Add a WAV under Source, or replace the pictures and voice with your
              own clip. <a href="#sourceHeading">Footage or voice</a> ·{' '}
              <a href="#brandExport">Preview and export</a> · <a href="#brandPack">Post pack</a>
            </p>
          ) : (
            <a href="/create/business" target="_blank" rel="noopener noreferrer">
              Start a new brand video in another tab
            </a>
          )}
          {!vault && (
            <Cloud
              draft={p}
              blocked={busy || loading || deviceBusy}
              open={open}
              tag={(id) => patch({ id })}
              apply={(notes) => {
                patch({ notes: { ...p.notes, ...notes } });
                say('Plan copy applied. Review and save online to update the draft.');
              }}
              onAccount={setOnline}
            />
          )}
          <Library
            take={{
              draft: p,
              assets: { video: clip, image: still?.file, voice: voice || undefined },
            }}
            actor={online}
            restore={restore}
            rights={rights}
            disabled={busy || loading}
            working={working}
          />
          {!online && (
            <details>
              <summary>
                {vault ? 'Local workspace · ' + vault.name : 'Save or reopen encrypted drafts'}
              </summary>
              <p>
                Up to five text projects in this browser. Local passphrases cannot be recovered. Use
                a unique passphrase. Clearing site data removes drafts. Locks after 15 minutes of
                inactivity.
              </p>
              {vault ? (
                <fieldset disabled={busy || loading}>
                  <button
                    onClick={() => {
                      const item = { ...p, id: p.id || crypto.randomUUID() };
                      patch({ id: item.id });
                      void save([item, ...vault.projects.filter((x) => x.id !== item.id)]);
                    }}
                  >
                    Save draft
                  </button>
                  <button onClick={lock}>Lock</button>
                  {vault.projects.map((d) => (
                    <div key={d.id}>
                      <button onClick={() => open(d)}>Open {d.title || 'Untitled'}</button>
                      <button
                        onClick={() => {
                          if (window.confirm('Delete this saved draft?')) {
                            void save(vault.projects.filter((x) => x.id !== d.id));
                            if (p.id === d.id) open(initial());
                          }
                        }}
                      >
                        Delete draft
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      if (window.confirm('Delete this workspace and all its local drafts?'))
                        void save(null);
                    }}
                  >
                    Delete workspace
                  </button>
                </fieldset>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (saving.current) return;
                    saving.current = true;
                    const form = e.currentTarget,
                      data = new FormData(form);
                    try {
                      const a = await unlock(
                        String(data.get('name')),
                        String(data.get('password')),
                        (e.nativeEvent as SubmitEvent).submitter?.id === 'new',
                      );
                      form.reset();
                      store(a);
                      say('Unlocked. Choose a draft or save your current edit.');
                    } catch (e) {
                      error(e);
                    } finally {
                      saving.current = false;
                    }
                  }}
                >
                  <label>
                    Local name
                    <input name="name" required pattern="[a-zA-Z0-9_\-]{3,24}" autoComplete="off" />
                  </label>
                  <label>
                    Passphrase · 12 characters minimum
                    <input
                      required
                      type="password"
                      name="password"
                      minLength={12}
                      autoComplete="off"
                    />
                  </label>
                  <button id="new" disabled={busy}>
                    Create local workspace
                  </button>
                  <button disabled={busy}>Unlock</button>
                </form>
              )}
            </details>
          )}
        </>
      )}
      {(guided || (online && !vault && p.id.startsWith('cloud:'))) && (
        <GuidedCreator current={guided?p:undefined} pending={guided?setPlanningOnly:undefined}
          restore={draft=>{open({...sample(),...draft});seek(0);say('Restored text. Check the scenes and confirm your rights again.');}}
          key={guided?"guest":JSON.stringify([online,p.id])}
          workspace={!guided && online && p.id.startsWith('cloud:') ? {actor:online,id:p.id.slice(6)} : undefined}
          disabled={busy || loading || deviceBusy}
          apply={(draft) => {
            setGuidedUndo((previous) => previous ?? ({
              title: p.title, idea: p.idea, kind: p.kind, style: p.style, start:p.start, end:p.end,
              ratio: p.ratio, words: [...p.words], notes: { ...p.notes },
            }));
            patch(draft);
            focusApplied.current=true;
            confirmRights(false);
            seek(0);
            say('Starting plan applied. Review the scenes and post text, then reconfirm your rights.');
          }}
        />
      )}
      <div hidden={guided && planningOnly} style={{display:guided && planningOnly?"none":"contents"}}>
      {guidedUndo && (
        <div className="guidedUndo" role="status">
          <span>Starting plan applied. Your previous title, scenes, format and post notes can be restored.</span>
          <button type="button" disabled={busy || loading || deviceBusy} onClick={() => {
            patch(guidedUndo);
            setGuidedUndo(null);
            confirmRights(false);
            seek(0);
            say('Previous edits restored. Reconfirm your rights before export.');
          }}>Undo starting plan</button>
        </div>
      )}
      {guided && <details className="guidedCreator">
        <summary>Develop these scenes into a longer film</summary>
        <p>Use a short title (44 characters or fewer). Take your current three lines and destination into a new portrait story. Add a specific example or another step, then choose a length. Bring your own footage and optional WAV recording.</p>
        <label>First destination<select value={p.network} onChange={e=>patch({network:e.target.value as Project['network']})}>
          {Object.keys(p.notes).map(n=><option key={n}>{n}</option>)}
        </select></label>
        <p>This replaces this tab’s unsaved draft. Only text and destination transfer. Save any other edits before continuing.</p>
        <button disabled={busy||loading||incomplete||p.title.length>44} onClick={()=>{
          const text=JSON.stringify({title:p.title,network:p.network,words:p.words,at:Date.now()});
          try{
            seed(text,Date.now());
            if(!confirm('Continue to a new story using the current three lines? Other edits will be left behind.'))return;
            sessionStorage.setItem(handoffKey,text);
            location.assign('/create/story#continue-story');
          }catch{say('Could not transfer the draft. Copy your three lines into the story editor instead.')}
        }}>Continue in story editor</button>
      </details>}
      {guided && (
        <details className="guidedCreator"><summary>Browse sample projects</summary><Examples
          preview={incomplete ? undefined : () => play(false)}
          p={p}
          busy={busy}
          choose={(next) => {
            open(next);
            say('');
          }}
        /></details>
      )}
      <section className="cutRoom" aria-label="Editing workspace">
        <div className="cutHeading"><div><small>MPDEE STUDIO　/　{p.ratio}</small>
          <h2>{p.title || 'Untitled video'}</h2></div>
          <span>{p.source ? 'Your footage' : branded(p) ? 'Brand draft' : 'Graphic draft'} · {Math.round((p.end-p.start)*10)/10}s</span>
        </div>
        {guided && !guidedUndo && p.title===sample().title && <p>Example project · Your own plan replaces this example when you apply it.</p>}
        <ol className="productionSteps" aria-label="Local editing stages">
          <li aria-current={needsScenes ? 'step' : undefined}>01　Scenes</li>
          <li aria-current={!needsScenes && !rights ? 'step' : undefined}>02　Check rights</li>
          <li aria-current={!needsScenes && rights ? 'step' : undefined}>03　{busy ? 'In progress' : done ? 'Export ready' : 'Export'}</li>
        </ol>
        <p>{p.source ? 'Check the captions against your footage before exporting.' : guided ? 'This preview uses graphics or stills. For a live-action film, add your own cleared footage in the full editor.' : <>This preview uses graphics or stills. <a style={{color:"inherit",textDecoration:"underline"}} href="#sourceHeading">Add your own footage</a> to use live action.</>}</p>
      </section>
      <div className="bench">
        {guided && (
          <Starter
            p={p}
            busy={busy}
            patch={(changes) => {
              patch(changes);
              const i = changes.words?.findIndex((w, j) => w !== p.words[j]) ?? -1;
              seek(i < 0 ? 0 : sceneSeek({...p,...changes},i));
              say('');
            }}
            advance={advance}
          />
        )}
        <section className="screen" id="brandExport">
          {guided && <h2>3 of 3 · Preview and download</h2>}
          <video
            hidden
            ref={player}
            playsInline
            preload="auto"
            onSeeked={() => {
              if (!busy && duration && canvas.current)
                draw(canvas.current, p, time, player.current!);
            }}
          />
          <canvas ref={canvas} aria-label="Video preview with the three caption blocks" />
          {guided ? (
            <>
              <p>
                {p.ratio} &middot; {length} seconds &middot; Silent
              </p>
              <div className="firstScenes" role="group" aria-label="Check a scene">
                {p.words.map((w, i) => (
                  <button
                    key={i}
                    disabled={busy}
                    aria-label={'Scene ' + (i + 1) + ' - ' + w}
                    aria-pressed={sceneAt(p,time).i === i}
                    onClick={() => seek(sceneSeek(p,i))}
                  >
                    {['Start', 'Tip', 'Finish'][i]}
                  </button>
                ))}
              </div>
              {!busy && (
                <button className="firstPreview" disabled={incomplete} onClick={() => play(false)}>
                  Preview
                </button>
              )}
            </>
          ) : (
            <label>
              Cover frame · {time.toFixed(1)}s
              <input
                type="range"
                disabled={busy || !valid}
                min={0}
                step=".05"
                max={valid ? length : 1}
                value={time}
                onChange={(e) => seek(+e.target.value)}
              />
            </label>
          )}
          {guided && (
            <>
              <h2>Before you download</h2>
              <label className="firstCheck">
                <input
                  type="checkbox"
                  checked={rights}
                  disabled={busy}
                  onChange={(e) => {
                    confirmRights(e.target.checked);
                    say('');
                  }}
                />
                I have the rights to use and export this content.
              </label>
              <p role="status">
                {incomplete
                  ? 'Fill in the topic and all three lines to continue.'
                  : !status
                    ? support === null
                      ? 'Checking video export support…'
                      : support === ''
                        ? 'You can preview here, but this browser cannot export this video.'
                        : rights
                          ? 'Ready. Keep this tab visible until the download starts.'
                          : 'Check your rights before exporting this video.'
                    : status}
              </p>
            </>
          )}
          {support !== null && (
            <p aria-live="polite">
              {formats[p.ratio].join(' × ')} ·{' '}
              {support.startsWith('video/mp4')
                ? 'MP4 preferred. Check playback before posting.'
                : support
                  ? 'WebM only. Some social apps need MP4. Use another browser for MP4.'
                  : guided
                    ? 'Choose Continue in full editor below. Under Device media and editable archives, download your private .mpdee file. Open it in a browser with video export.'
                    : 'Video export unavailable. Use Device media and editable archives to move a supported project to another browser. Keep your original files.'}
            </p>
          )}
          {busy ? (
            <>
              <progress aria-label="Playback progress" value={pct} max={100} />
              <button onClick={() => controller.current?.abort()}>Cancel</button>
            </>
          ) : (
            <>
              {!guided && (
                <button disabled={!valid || loading || deviceBusy} onClick={() => play(false)}>
                  Preview
                </button>
              )}
              <button
                disabled={
                  incomplete || !valid || loading || deviceBusy || !rights || !support
                }
                className="primary"
                onClick={() => play(true)}
              >
                Export video
              </button>
              {shareClip && rights && (
                <button
                  onClick={async () => {
                    try {
                      await navigator.share({ files: [shareClip] });
                    } catch {
                      say('Sharing stopped. Your download is still available.');
                    }
                  }}
                >
                  Share last export
                </button>
              )}
            </>
          )}
          {p.style === 'Brand photos' && !still ? (
            <p>
              Photos are missing. Open the editable archive under device media or switch to numbered
              graphics.
            </p>
          ) : (
            !valid && <p>Choose a valid trim of 1–60 seconds. Reselect any missing source video.</p>
          )}
        </section>
        {!guided && (
          <fieldset disabled={busy || deviceBusy} className="controls">
            <h2 tabIndex={-1} id="sourceHeading">
              01　Source
            </h2>
            <button
              onClick={() => open({ ...initial(), idea: '', title: '', words: ['', '', ''] })}
            >
              New draft
            </button>
            <label>
              <input
                type="checkbox"
                checked={compact}
                onChange={(e) => compress(e.target.checked)}
              />
              Smaller export for Buffer drafts · reduced quality, check file size after export
            </label>
            {!starter&&!business&&!guided&&!online&&!vault&&!p.id&&!clip&&!voice&&!still&&!p.source&&JSON.stringify(p)===JSON.stringify(initial())&&
              <TwoShots blocked={busy||loading||deviceBusy||rights} useCut={async f=>{
                if(busy||loading||deviceBusy||rights||clip||voice||still||p.source||JSON.stringify(p)!==JSON.stringify(initial()))return
                const t=generation.current
                confirmRights(false)
                await select(f,undefined,true)
                if(generation.current===t+1)say('Silent cut added. Check your captions and confirm rights again. Backups contain this cut only.')
              }}/> }
            <label className="right">
              <input id="producer-rights"
                type="checkbox"
                checked={rights}
                onChange={(e) => {
                  confirmRights(e.target.checked);
                  if (!e.target.checked) {
                    attach(null);
                    showStill(undefined);
                    if (p.style === 'Brand photos') patch({ style: 'Brand' });
                    if (!loading) generation.current++;
                  }
                  if (!e.target.checked && p.source) {
                    clear();
                    patch({ source: false });
                  }
                }}
              />
              I have the rights to use and export this content, including any audio.
            </label>
            <label>
              Choose video · MP4, WebM or MOV up to 50 MiB
              <small style={{display:'block'}}>Video stays on this device. Keep your original. Editable backups include the current clip and settings and must fit within 16 MiB.</small>
              {clip && clip.size >= 16 * 1048576 && <strong role="status">Too large for backup. Editing and export remain available.</strong>}
              <input id="producer-media"
                type="file"
                ref={file}
                disabled={!rights || loading}
                accept="video/mp4,video/webm,video/quicktime,.mov"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    if (
                      branded(p) &&
                      (voice || still) &&
                      !confirm(
                        'Replace your photos and recording with this clip? Save an editable archive first if you need them.',
                      )
                    ) {
                      e.target.value = '';
                      return;
                    }
                    if (p.style === 'Brand photos') patch({ style: 'Brand' });
                    void select(f);
                  }
                }}
              />
            </label>
            <small>
              1–60 seconds · 50 MiB · 1080p maximum. Chrome desktop recommended. Editing stays on
              this device.
            </small>
            {p.style === 'Brand photos' && (
              <button
                onClick={() => {
                  if (!still || confirm('Remove all three crops from this edit?')) {
                    showStill(undefined);
                    patch({ style: 'Brand' });
                  }
                }}
              >
                Switch to numbered graphics
              </button>
            )}
            {!p.source && p.style !== 'Brand photos' && (
              <>
                <label>
                  Still image · PNG or JPEG
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    disabled={!rights || loading}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      const token = ++generation.current;
                      load(true);
                      try {
                        const bitmap = await (await import('./device')).picture(f);
                        if (token !== generation.current) {
                          bitmap.close();
                          return;
                        }
                        showStill({ file: f, bitmap });
                        say('Image ready. Edit captions and crop below.');
                      } catch (e) {
                        error(e);
                      } finally {
                        if (token === generation.current) load(false);
                      }
                    }}
                  />
                </label>
                {still && <button onClick={() => showStill(undefined)}>Remove image</button>}
              </>
            )}
            {(p.source || loading) && (
              <button
                onClick={() => {
                  clear();
                  patch({ source: false, start: 0, end: 12 });
                }}
              >
                {loading ? 'Cancel load' : 'Remove clip'}
              </button>
            )}
            <label>
              Idea
              <input
                value={p.idea}
                maxLength={44}
                placeholder="e.g. pack for a weekend"
                onChange={(e) => patch({ idea: e.target.value })}
              />
            </label>
            {!p.source && !still && (
              <Brief
                key={briefKey}
                p={p}
                apply={(v) => {
                  patch(v);
                  seek(0);
                  say('Scenes updated. Preview and check each caption.');
                }}
              />
            )}
            {!p.source && (
              <>
                <label>
                  Optional voice recording (WAV)
                  <input
                    type="file"
                    accept=".wav,audio/wav"
                    disabled={!rights || loading}
                    onChange={async (e) => {
                      const f = e.target.files?.[0],
                        token = ++generation.current;
                      e.target.value = '';
                      attach(null);
                      if (!f) return;
                      try {
                        const b = await f.slice(0, 44).arrayBuffer(),
                          v = new DataView(b);
                        if (
                          !/\.wav$/i.test(f.name) ||
                          !['audio/wav', 'audio/x-wav', 'audio/wave'].includes(f.type) ||
                          f.size > 12 * 1048576 ||
                          b.byteLength < 44 ||
                          v.getUint32(0) !== 0x52494646 ||
                          v.getUint32(8) !== 0x57415645 ||
                          v.getUint32(12) !== 0x666d7420 ||
                          v.getUint16(20, true) !== 1 ||
                          ![1, 2].includes(v.getUint16(22, true)) ||
                          v.getUint16(34, true) !== 16 ||
                          v.getUint32(24, true) > 48000 ||
                          v.getUint32(24, true) < 8000
                        )
                          throw Error('Choose a 16-bit PCM WAV up to 12 MiB.');
                        if (token === generation.current) {
                          attach(f);
                          say('Recording selected. Preview to verify the sound.');
                        }
                      } catch (e) {
                        error(e);
                      }
                    }}
                  />
                </label>
                <p>
                  16-bit PCM WAV, up to 12 MiB and 60 seconds. Audio starts at the first scene and
                  ends with the video or recording. Reselect it after reopening a project.
                </p>
                {voice && (
                  <div>
                    <p role="status">
                      {summary && timing ? (
                        <>
                          Recording {summary.duration.toFixed(2)}s · Video {length.toFixed(2)}s. {timing.advice}
                          {summary.overload && ' Loud peaks detected. Listen for distortion.'}
                        </>
                      ) : audioCheck?.file === voice ? 'Could not measure this recording. Check it in preview.' : 'Checking recording length…'}
                    </p>
                    {summary && summary.finalSound > 0 && Math.abs(length-summary.suggested)>.01 && (
                      <button type="button" onClick={()=>{
                        patch({start:0,end:summary.suggested});
                        seek(0);
                        say('Video timing adjusted. Check the scene changes in preview.');
                      }}>Fit video to recording · {summary.suggested.toFixed(2)}s</button>
                    )}
                    {timing?.cutsSpeech && (
                      <label>
                        <input type="checkbox" checked={allowTrim} onChange={e=>setAllowTrim(e.target.checked)} />
                        Intentionally cut the recording at {length.toFixed(2)}s
                      </label>
                    )}
                    <button onClick={() => attach(null)}>Remove recording</button>
                  </div>
                )}
              </>
            )}
            <label>
              Story structure
              <select value={p.kind} onChange={(e) => patch({ kind: e.target.value })}>
                {['Tutorial', 'Before and after', 'Announcement'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <button
              disabled={!p.idea.trim()}
              onClick={() => patch({ title: p.idea, words: storyboard(p) })}
            >
              Replace captions with outline
            </button>
            <h2>02　Edit</h2>
            <label>
              Video title
              <input
                value={p.title}
                maxLength={64}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <div className="pair">
              <label>
                Frame
                <select
                  value={p.ratio}
                  onChange={(e) => patch({ ratio: e.target.value as Project['ratio'] })}
                >
                  {Object.keys(formats).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {still && branded(p) ? (
                <p>Photo crops are fixed in this edit.</p>
              ) : p.source || still ? (
                <label>
                  Crop
                  <select value={p.fit} onChange={(e) => patch({ fit: e.target.value })}>
                    <option>Fit</option>
                    <option>Fill</option>
                  </select>
                </label>
              ) : (
                <label>
                  Motion
                  <select value={p.style} onChange={(e) => patch({ style: e.target.value })}>
                    {p.style === 'Brand photos' && <option>Brand photos</option>}
                    <option>Brand</option>
                    <option>Sunset</option>
                    <option>Orbit</option>
                    <option>Pulse</option>
                    {[...modes, ...topics.map((t) => t.style)].map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {branded(p) && (
              <label>
                Closing colour
                <input
                  type="color"
                  value={p.secondary ?? '#ffce70'}
                  onChange={(e) => patch({ secondary: e.target.value })}
                />
              </label>
            )}
            <label>
              Accent
              <input
                type="color"
                value={p.colour}
                onChange={(e) => patch({ colour: e.target.value })}
              />
            </label>
            <div className="pair">
              {(['start', 'end'] as const).map((k) => (
                <label key={k}>
                  {k === 'start' ? 'Start' : 'End'} (s)
                  <input
                    type="number"
                    min={0}
                    max={duration || 60}
                    step=".01"
                    value={p[k]}
                    onChange={(e) => {
                      seek(0);
                      patch({ [k]: Number(e.target.value) });
                    }}
                  />
                </label>
              ))}
            </div>
            {p.words.map((w, i) => (
              <label key={i}>
                {['Hook', 'Key point', 'Closing line'][i]} ·{' '}
                {valid ? cuts(p)[i].toFixed(1) : '–'}s
                <input
                  maxLength={64}
                  value={w}
                  onChange={(e) =>
                    patch({ words: p.words.map((x, j) => (j === i ? e.target.value : x)) })
                  }
                />
              </label>
            ))}
            <h2>03　Prepare your post</h2>
            <label>
              Destination
              <select
                value={p.network}
                onChange={(e) => patch({ network: e.target.value as Network })}
              >
                {destinations.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <p>
              Prepare copy for {p.network}. Post manually or save your project online and use the
              Buffer draft panel above.
            </p>
            <label>
              {p.network} description
              <textarea
                rows={4}
                value={p.notes[p.network]}
                maxLength={600}
                onChange={(e) => patch({ notes: { ...p.notes, [p.network]: e.target.value } })}
              />
            </label>
            <button
              disabled={!rights || !valid || loading}
              onClick={() => canvas.current?.toBlob((b) => b && download(b, 'cover.png'))}
            >
              Cover PNG
            </button>
            <button
              disabled={!valid || !cues(p)}
              onClick={() => download(new Blob([cues(p)]), 'captions.srt')}
            >
              Captions SRT
            </button>
            <button
              onClick={() =>
                download(new Blob([p.title + '\n\n' + p.notes[p.network]]), p.network + '.txt')
              }
            >
              Post text
            </button>
            <button
              onClick={() =>
                download(
                  new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }),
                  'project.json',
                )
              }
            >
              Project JSON
            </button>
            <p>
              Up to 50 MiB input, 32 MiB recorded output. Keep this tab visible. MOV support depends
              on your device. Some exports run in real time. Trim points are approximate. Keep
              private material out of the source clip. Motion templates are silent unless you attach
              a recording. Your browser chooses MP4 or WebM. Review your download before sharing.
            </p>
            <div id="brandPack"></div>
            <Planner p={p} clip={rights && rendered?.key === renderKey ? rendered.file : null} />
            {p.history.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
          </fieldset>
        )}
      </div>
      {guided && (
        <section className="firstNext">
          <h2>{done ? 'Your video is ready' : 'Want more control?'}</h2>
          {done && (
            <p>
              Check your downloads and play the file before sharing. Nothing was posted. Your edits
              will disappear if you close this tab without saving.
            </p>
          )}
          <p>
            Continue with this project to change the timing, download captions or prepare different
            posts for each platform.
          </p>
          <button disabled={busy} onClick={() => advance(false)}>
            Continue in full editor
          </button>
          <p>
            Optional account · Save online and open the publication calendar to plan dates.
            Use the invitation link above for the private pilot. Buffer transfers are on hold. Automatic publishing is
            unavailable.
          </p>
        </section>
      )}
      </div>
      <PostReview key={online || "signed-out"} />
      {guided && <p><a href="/create/story" target="_blank" rel="noopener noreferrer">Longer story with narration (new tab)</a></p>}
      <footer id="privacy">
        <h2>Private by design</h2>
        <p>
          Use only material you own or have permission to share. Workspace names are visible on this
          device. The optional guest text copy is unencrypted in this tab. Local workspace drafts are encrypted in this browser. Online drafts are stored on our server
          with your creator account. Downloads are separate, unencrypted files. Delete saved
          projects above and remove downloads separately. Optional Buffer access uses separate
          consent. No scheduled posts, fees or revenue sharing in this beta.
        </p>
        <Link href="/create/privacy">Privacy and beta terms</Link> ·{' '}
        <a href="mailto:creative@mpdee.co.uk?subject=Studio%20support">Report misuse or get help</a>{' '}
        · <Link href="/">MPDEE Creative</Link>
      </footer>
    </main>
  );
}
