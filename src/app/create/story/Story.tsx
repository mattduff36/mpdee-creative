'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {download,initial,inspectFile,destinations,type Network} from '../local';
import {picture} from '../device';
import {handoffKey,seed,retime} from './seed';
import {timingRepair} from './timingRepair';
import {Revise} from './SceneRevision';
import FirstFilm from './FirstFilm';
import {encodeDraft,readDraft} from './draft';
import { PostReview } from '../PostReview';
import Planner from '../Planner';
import {voiceReview} from '../voiceReview';
import {paint} from './paint';
import {playStory} from './play';
import {coverIndices,finish,review,storyboard,subtitles,themes,type Beat,type Theme} from './timeline';

const sample='Why does the path follow the canal?\nHorses walked here, towing boats.\nThat’s why it’s called a towpath.';
export default function Story(){
  const [input,script]=useState(sample),[rows,setRows]=useState(()=>storyboard(sample));
  const [requireClip,needClip]=useState(true);
  const [title,name]=useState('The towpath'),[theme,style]=useState<Theme>('Field notes');
  const [history,save]=useState<Beat[][]>([]),[active,select]=useState(0);
  const [rights,confirm]=useState(false),[busy,work]=useState(false),[loading,load]=useState(false);
  const [note,say]=useState('Start with the example or replace it with your own story.');
  const [photos,images]=useState<ImageBitmap[]>([]);
  const [sound,voice]=useState<AudioBuffer>();
  const [background,footage]=useState<HTMLVideoElement>();
  const [clip,keep]=useState<File|null>(null);
  const [progress,mark]=useState(0);
  const canvas=useRef<HTMLCanvasElement>(null),job=useRef<AbortController|null>(null);
  const alive=useRef(true),assets=useRef<ImageBitmap[]>([]);
  const [network,choose]=useState<Network>('YouTube');
  const [copies,changeCopy]=useState<Partial<Record<Network,string>>>({});
  const [credit,creditLine]=useState('');
  const [result,url]=useState('');
  const [target,aim]=useState(24);
  useEffect(()=>{
    if(location.hash!=='#continue-story')return;
    window.history.replaceState(window.history.state,'',location.pathname+location.search);
    try{
      const text=sessionStorage.getItem(handoffKey);
      sessionStorage.removeItem(handoffKey);
      const next=seed(text||'',Date.now());
      setRows(next.rows);script(next.rows.map(r=>r.text).join('\n'));name(next.title);choose(next.network);
      needClip(true);confirm(false);save([]);keep(null);
      say('Your three lines are here. Add a real example before the ending, then estimate the timing. Confirm the facts and attach footage before exporting.');
    }catch{say('No current handoff was found. This is the example. Paste your own script below.')}
  },[]);
  const summary=useMemo(()=>sound?voiceReview(sound):null,[sound]);
  const duration=finish(rows,sound?.duration||0);
  const film=useMemo(()=>({title,theme,photos,rows,duration}),[title,theme,photos,rows,duration]);
  const issues=useMemo(()=>{
    try{
      const r=review(rows,sound?.duration||0,photos.length,summary?.finalSound||0);
      if(background && background.duration+.03<duration)r.errors.push('Choose a background at least '+duration.toFixed(2)+' seconds long or remove it.');
      if(!title.trim())r.errors.push('Give your video a title.');
      if(sound&&!summary?.finalSound)r.warnings.push('No audible voice detected. Check the recording.');
      return r;
    }catch(e){return {errors:[(e as Error).message],warnings:[]}}
  },[rows,sound,summary,photos,background,duration,title]);
  const [previewTiming,showTiming]=useState<Beat[]>();
  const undoButton=useRef<HTMLButtonElement>(null);
  const timing=useMemo(()=>timingRepair({rows,voice:!!sound,images:photos.length,footage:background?.duration}),[rows,sound,photos,background]);
  const b=rows[active];
  const track=useMemo(()=>({srt:subtitles(rows),sourceCredit:[credit,...rows.filter(r=>r.photo>0).map(r=>r.credit)].filter(Boolean).join('\n')||undefined,times:coverIndices(rows).map(i=>(rows[i].start+rows[i].end)/2)}),[rows,credit]);
  const project=useMemo(()=>{
    const draft=initial();
    const text=[title,rows[0].text,rows[rows.length-1].text,credit].filter(Boolean).join('\n');
    for(const n of destinations)draft.notes[n]=copies[n]??text;
    return {...draft,title,idea:title,words:coverIndices(rows).map(i=>rows[i].text),end:duration};
  },[rows,title,duration,copies,credit]);
  useEffect(()=>{
    alive.current=true;
    return ()=>{alive.current=false;job.current?.abort();assets.current.forEach(x=>x.close())};
  },[]);
  useEffect(()=>()=>{if(background){URL.revokeObjectURL(background.src);background.removeAttribute('src');background.load()}},[background]);
  useEffect(()=>{
    if(!clip){url('');return}
    const src=URL.createObjectURL(clip);url(src);return ()=>URL.revokeObjectURL(src);
  },[clip]);
  useEffect(()=>{
    if(busy||!canvas.current||issues.errors.length)return;
    const t=(b.start+b.end)/2;
    const draw=()=>{if(canvas.current&&!job.current)paint(canvas.current,film,t,background)};
    if(!background){draw();return}
    background.onseeked=draw;
    background.currentTime=t;
    if(!background.seeking)draw();
    return ()=>{background.onseeked=null};
  },[busy,b,film,background,issues]);
  function saveDraft(){
    try {
      download(encodeDraft({version:1,title,theme,requireClip,rows,credit,copies}),'studio-story.json');
      say('Story draft saved. Keep the original media alongside the draft.');
    } catch(e){say((e as Error).message)}
  }
  async function resume(file:File){
    if(loading||busy)return;
    load(true);
    try {
      const draft=await readDraft(file);
      if(!alive.current||!window.confirm('Replace this story and clear its media? Save your current draft first if you need it.'))return;
      assets.current.forEach(im=>im.close());assets.current=[];images([]);
      footage(undefined);voice(undefined);save([]);select(0);setRows(draft.rows);
      name(draft.title);style(draft.theme);script(subtitles(draft.rows));needClip(draft.requireClip);
      creditLine(draft.credit);changeCopy(draft.copies);choose('YouTube');
      invalidate();say('Draft opened. Reattach any footage, photos in their original order and WAV, then review before exporting.');
    } catch(e){say((e as Error).message)}
    finally{load(false)}
  }
  function invalidate(){
    showTiming(undefined);keep(null);confirm(false);say('Draft changed. Check the new version before exporting.');
  }
  function replace(next:Beat[],index:number){
    save(h=>[rows,...h].slice(0,30));setRows(next);select(index);invalidate();
  }
  function applyTiming(){
    if(busy||loading||job.current||previewTiming!==rows||timing.state!=='ready')return;
    const checked=timingRepair({rows,voice:!!sound,images:photos.length,footage:background?.duration});
    showTiming(undefined);
    if(checked.state!=='ready'){
      say(checked.state==='held'?checked.reason:'Check the current scenes again.');
      return;
    }
    replace(checked.next,checked.changed[0]);
    say('Timing changed. Preview the scenes against your visuals and check permissions again before a new export. Undo scene edit restores the old timing.');
    requestAnimationFrame(()=>undoButton.current?.focus());
  }
  function edit(change:Partial<Beat>){replace(rows.map((r,i)=>i===active?{...r,...change}:r),active)}
  function read(text:string){
    try{const next=storyboard(text);replace(next,0);script(text);say('Check the timing and choose a visual for each scene.')}
    catch(e){say((e as Error).message)}
  }
  async function add(file:File,kind:'photo'|'background'|'sound'|'captions'){
    if(loading||busy)return;
    load(true);
    try{
      if(kind==='captions'){
        if(file.size>16000)throw Error('Use a UTF-8 SRT up to 16 KB.');
        read(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));return;
      }
      if(kind==='photo'){
        if(photos.length>=6)throw Error('Use up to six photographs.');
        const im=await picture(file);
        if(!alive.current){im.close();return}
        if([...photos,im].reduce((s,x)=>s+x.width*x.height,0)>18000000){
          im.close();throw Error('Resize your images to stay below 18 megapixels combined.');
        }
        assets.current=[...photos,im];images(assets.current);if(!rows.some(r=>r.photo===assets.current.length))edit({photo:assets.current.length,credit:''});else invalidate();
      }else if(kind==='sound'){
        if(file.size>12*1048576||file.size<44||!/\.wav$/i.test(file.name))throw Error('Use a 16-bit PCM WAV up to 12 MiB.');
        const raw=await file.arrayBuffer(),v=new DataView(raw);
        if(v.getUint32(0)!==0x52494646||v.getUint32(8)!==0x57415645||v.getUint32(12)!==0x666d7420||
          v.getUint16(20,true)!==1||v.getUint16(34,true)!==16||![1,2].includes(v.getUint16(22,true))||
          v.getUint32(24,true)>48000||v.getUint32(24,true)<8000)throw Error('Use a mono or stereo 16-bit PCM WAV.');
        const buffer=await new OfflineAudioContext(1,1,24000).decodeAudioData(raw);
        voiceReview(buffer);voice(buffer);
      }else{
        await inspectFile(file);
        const v=document.createElement('video');v.muted=true;v.playsInline=true;
        const src=URL.createObjectURL(file);
        try{
          await new Promise<void>((ok,fail)=>{
            const error=()=>{clearTimeout(limit);fail(Error('Choose a playable clip up to 60 seconds and 1080p.'))};
            const limit=setTimeout(error,10000);
            v.onloadedmetadata=()=>{if(!Number.isFinite(v.duration)||v.duration>60||!v.videoWidth||v.videoWidth*v.videoHeight>2073600||Math.max(v.videoWidth,v.videoHeight)>1920)error()};
            v.onloadeddata=()=>{clearTimeout(limit);ok()};v.onerror=error;v.src=src;v.load();
          });
          if(!alive.current){URL.revokeObjectURL(src);return}
          footage(v);setRows(rows.map(r=>({...r,line:undefined})));save([]);
        }catch(e){URL.revokeObjectURL(src);v.removeAttribute('src');v.load();throw e}
      }
      invalidate();say('Added on this device. Check the scenes and confirm permissions.');
    }catch(e){say((e as Error).message)}
    finally{load(false)}
  }
  async function run(record:boolean){
    if((requireClip&&!background)||!canvas.current||busy||loading||issues.errors.length||job.current||(!rights&&record))return;
    const controller=new AbortController();job.current=controller;work(true);mark(0);
    say(record?'Recording locally. Keep this tab visible.':'Playing your current draft.');
    try{
      const file=await playStory(canvas.current,film,background,sound,record,controller.signal,mark);
      if(file&&!controller.signal.aborted){
        keep(file);say('Review the exported file below, then save it or prepare a post pack.');
      }else say('Preview finished.');
    }catch(e){say((e as Error).message)}
    finally{work(false);job.current=null}
  }
  function upload(kind:Parameters<typeof add>[1],label:string,accept:string){
    return <label>{label}<input type="file" accept={accept} onChange={e=>{
      const f=e.target.files?.[0];e.target.value='';if(f)void add(f,kind);
    }}/></label>;
  }
  return <main className="storyMaker">
    <header><a href="/create">MPDEE Studio</a> / Story editor</header>
    {process.env.NEXT_PUBLIC_LOCAL_FILM_TEST==="1"&&<FirstFilm/>}
    <h1>Tell a longer story</h1>
    <p>Up to 60 seconds, made on this device. Files stay in this tab. Download before closing. No sign-in, fees or automatic posting.</p>
    <details className="resumeDraft"><summary>Save your work or reopen a story</summary>
      <p>A private JSON file keeps your applied scenes, timing, style, credits and post text. Save any new script as scenes first. Footage, photos, audio and permissions stay out of the file. Reattach media when you return.</p>
      <button disabled={busy||loading} onClick={saveDraft}>Save editable draft</button>
      <label>Open a saved draft<input type="file" accept=".json" disabled={busy||loading} onChange={e=>{
        const f=e.target.files?.[0];e.target.value='';if(f)void resume(f);
      }}/></label>
    </details>
    <div className="filmDesk">
      <section aria-label="Film preview">
        <canvas ref={canvas} width={720} height={1280} aria-label="Portrait story preview"/>
        <p>{duration.toFixed(2)} seconds · {rows.length} scenes · {sound?'Your WAV':'Silent'}</p>
        <p role="status">{note}</p>
        {requireClip&&!background&&<p>Text layout only. Add your real footage below to enable playback and export.</p>}
        {issues.errors.map(x=><p key={x} role="alert">{x}</p>)}
        {issues.warnings.map(x=><p key={x}>{x}</p>)}
        {busy?<><progress aria-label="Playback progress" max={duration} value={progress}/><button onClick={()=>job.current?.abort()}>Cancel</button></>:
        <><button disabled={loading||(requireClip&&!background)||!!issues.errors.length} onClick={()=>run(false)}>Preview story</button>
        <label><input type="checkbox" checked={rights} disabled={loading} onChange={e=>{confirm(e.target.checked);if(!e.target.checked)keep(null)}}/> I have checked the facts, permissions, credits and narration for this revision.</label>
        <button className="recordStory" disabled={!rights||loading||(requireClip&&!background)||!!issues.errors.length} onClick={()=>run(true)}>Export story</button></>}
      </section>
      <div>
        <fieldset disabled={busy||loading}>
          <legend>1 · Script and style</legend>
          <label>Production style<select value={requireClip?'clip':'text'} onChange={e=>{needClip(e.target.value==='clip');invalidate()}}>
            <option value="clip">Real footage required</option>
            <option value="text">Allow type and photos without video</option>
          </select></label>
          <label>Title<input value={title} maxLength={44} onChange={e=>{name(e.target.value);invalidate()}}/></label>
          <label>Visual style<select value={theme} onChange={e=>{style(e.target.value as Theme);invalidate()}}>{themes.map(o=><option key={o}>{o}</option>)}</select></label>
          <details open><summary>New script or timed captions</summary>
          <p>One line per scene, up to 24. Timing is estimated from text. For a recorded voice, import its matching SRT file.</p>
          <label>New script<textarea rows={4} value={input} maxLength={16000} onChange={e=>script(e.target.value)}/></label>
          <button onClick={()=>read(input)}>Replace scenes from script</button>
          <label>Target length for plain lines<select value={target} onChange={e=>aim(Number(e.target.value))}>
            {[24,36,60].map(t=><option value={t} key={t}>{t} seconds</option>)}
          </select></label>
          <p>Use at least four lines. This replaces the scene settings with a timed draft and leaves a short closing pause. Undo restores the previous scenes.</p>
          <button onClick={()=>{
            try{replace(retime(input,target),0);say('Timing estimated. Check the cut against your footage and voice.')}
            catch(e){say((e as Error).message)}
          }}>Estimate scene timing</button>
          {upload('captions','Replace scenes from SRT','.srt')}
          </details>
          <p>Use only material you have permission to edit. The background is centre-cropped and muted. Start your WAV at the beginning of the film.</p>
          {upload('sound','Optional narration · PCM WAV','.wav')}
          {sound&&<button onClick={()=>{voice(undefined);invalidate()}}>Remove narration</button>}
          <p>Keep your original footage. A saved story file holds the edit only. Reattach your video and narration after reopening.</p>
          {upload('background','Background footage · up to 50 MiB','.mp4,.mov,.webm')}
          {background&&<button onClick={()=>{footage(undefined);setRows(rows.map(r=>({...r,line:undefined})));save([]);invalidate()}}>Remove background</button>}
        </fieldset>
        <fieldset disabled={busy||loading}>
          <legend>2 · Direct the scenes</legend>
          {timing.state==='held'&&<p>Timing help · {timing.reason}</p>}
          {timing.state==='ready'&&(previewTiming!==rows?
            <button type="button" onClick={()=>showTiming(rows)}>Preview timing repair</button>:
            <div>
              <strong>Give captions time to read</strong>
              <p>Local timing only. Words and media stay unchanged. Check the new times against your shots, especially imported captions. The current export will be cleared.</p>
              <p>Story length · {duration.toFixed(3)}s → {timing.duration.toFixed(3)}s</p>
              <ul>{timing.changed.map(i=><li key={i}>Scene {i+1} · {rows[i].start.toFixed(3)}–{rows[i].end.toFixed(3)}s → {timing.next[i].start.toFixed(3)}–{timing.next[i].end.toFixed(3)}s</li>)}</ul>
              <button type="button" onClick={applyTiming}>Apply timing repair</button>
              <button type="button" onClick={()=>showTiming(undefined)}>Keep original timing</button>
            </div>)}
          <Revise rows={rows} apply={change=>replace(change.next,change.index)}/>
          <label>Scene<select value={active} onChange={e=>select(Number(e.target.value))}>{rows.map((r,i)=><option key={i} value={i}>{i+1} · {r.start.toFixed(2)}s · {r.text.slice(0,36)}</option>)}</select></label>
          <label>Caption<textarea maxLength={110} value={b.text} onChange={e=>edit({text:e.target.value})}/></label>
          <label>Display heading (optional)<input maxLength={44} value={b.heading} onChange={e=>edit({heading:e.target.value})}/></label>
          <div className="sceneTimes">{(['start','end'] as const).map(k=><label key={k}>{k==='start'?'Start':'End'} in seconds<input type="number" min={0} max={60} step=".001" value={b[k]} onChange={e=>edit({[k]:Number(e.target.value)})}/></label>)}</div>
          {background&&<details>
            <summary>Highlight a detail in the footage</summary>
            <label><input type="checkbox" checked={!!b.line} onChange={e=>edit({line:e.target.checked?[24,45,68,45]:undefined})}/> Draw a guide across this scene</label>
            {b.line&&<><p>Position the two ends as percentages from the left and top. Check the moving shot in preview.</p>
            <div className="sceneTimes">{['Start X','Start Y','Finish X','Finish Y'].map((label,i)=>
              <label key={label}>{label}<input type="number" min={0} max={100} step="0.1" value={b.line![i]} onChange={e=>edit({line:b.line!.map((x,j)=>i===j?Number(e.target.value):x)})}/></label>)}</div></>}
          </details>}
          <label>Picture<select value={b.photo} onChange={e=>edit({photo:Number(e.target.value),credit:''})}><option value="0">No photograph</option>{photos.map((_,i)=><option value={i+1} key={i}>Photo {i+1}</option>)}</select></label>
          {photos.length<6&&upload('photo','Add photo to this scene · JPEG or PNG','.png,.jpeg,.jpg')}
          {b.photo>0&&<label>Photo credit<input value={b.credit} maxLength={60} onChange={e=>edit({credit:e.target.value})}/></label>}
          <button ref={undoButton} disabled={!history.length} onClick={()=>{const prev=history[0];setRows(prev);select(Math.min(active,prev.length-1));save(history.slice(1));invalidate()}}>Undo scene edit</button>
          <button disabled={!!issues.errors.length} onClick={()=>download(new Blob([track.srt],{type:'text/plain'}),'captions.srt')}>Save captions and timing</button>
        </fieldset>
        {clip&&result&&<fieldset disabled={busy||loading}>
          <legend>3 · Review and save</legend>
          <video controls playsInline src={result} aria-label="Exported film"/>
          <button onClick={()=>download(clip,clip.name)}>Save video</button>
          <label>Source credits for default captions<textarea value={credit} maxLength={600} onChange={e=>creditLine(e.target.value)}/></label>
          <label>Post destination<select value={network} onChange={e=>choose(e.target.value as Network)}>{destinations.map(n=><option key={n}>{n}</option>)}</select></label>
          <label>Post copy<textarea rows={5} maxLength={1800} value={project.notes[network]} onChange={e=>changeCopy({...copies,[network]:e.target.value})}/></label>
          <p>Custom copy stays as written. Check each destination after any changes.</p>
          <Planner p={project} clip={clip} track={track}/>
        </fieldset>}
      </div>
    </div>
    <PostReview />
  </main>
}
