'use client';
import {useEffect,useRef,useState} from 'react';
import {reviewSheet} from './reviewSheet';
import Planner from '../Planner';
import {initial,destinations,type Network,download} from '../local';
import {useMemo} from 'react';
import {playStory} from './play';
import {review,subtitles,themes,type Beat,type Theme} from './timeline';

const stock=process.env.NEXT_PUBLIC_FILM_STOCK;
const provider=stock==='pixabay'||stock==='pexels'?stock:'commons';
type Result={file:File;rows:Beat[];duration:number;title:string;source:string};
function Handoff({cut}:{cut:Result}){
 const [network,select]=useState<Network>('YouTube');
 const [notes,update]=useState<Partial<Record<Network,string>>>({});
 const track=useMemo(()=>({srt:subtitles(cut.rows),sourceCredit:cut.source,times:[cut.rows[0],cut.rows[Math.floor(cut.rows.length/2)],cut.rows[cut.rows.length-1]].map(r=>(r.start+r.end)/2)}),[cut]);
 const project=useMemo(()=>{
  const p=initial();
  const words=[cut.rows[0],cut.rows[Math.floor(cut.rows.length/2)],cut.rows[cut.rows.length-1]].map(row=>row.text);
  for(const n of destinations)p.notes[n]=notes[n]??[cut.title,words[0],words[words.length-1],cut.source].join('\n');
  return {...p,title:cut.title,idea:cut.title,words,end:cut.duration};
 },[notes,cut]);
 return <fieldset>
 <legend>Prepare a manual post</legend>
 <p>Review the facts and the footage. Keep the original credit and disclose the AI narration. Nothing posts automatically.</p>
 <button onClick={()=>download(new Blob([track.srt],{type:'text/plain'}),'captions.srt')}>Save subtitles</button>
 <label>Platform<select value={network} onChange={e=>select(e.target.value as Network)}>{destinations.map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Caption for {network}<textarea rows={5} maxLength={1800} value={project.notes[network]} onChange={e=>update({...notes,[network]:e.target.value})}/></label>
 <Planner p={project} clip={cut.file} track={track}/>
 </fieldset>
}
export default function FirstFilm(){
 const [examples,offer]=useState<string[]>([]);
 const [cut,keep]=useState<Result>();
 const [local,enable]=useState(false),[brief,set]=useState(''),[ok,consent]=useState(false);
 const [running,setRunning]=useState(false);
 const [status,say]=useState(''),[source,credit]=useState(''),[url,show]=useState(''),[srt,captions]=useState('');
 const player=useRef<HTMLVideoElement>(null);
 const canvas=useRef<HTMLCanvasElement>(null),controller=useRef<AbortController|null>(null);
 useEffect(()=>{enable(location.origin==='http://127.0.0.1:39792');return ()=>controller.current?.abort()},[]);
 useEffect(()=>{
  if(!local)return;
  const job=new AbortController();
  fetch('http://127.0.0.1:39793/samples',{signal:job.signal,cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
   if(Array.isArray(data?.briefs)&&data.briefs.length<=10&&data.briefs.every((b:unknown)=>typeof b==='string'&&b.length<401))offer(data.briefs);
  }).catch(()=>{});
  return ()=>job.abort();
 },[local]);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 if(!local)return null;
 async function create(){
  if(!ok||(examples.length>0&&!examples.includes(brief))||!brief.trim()||controller.current||!canvas.current)return;
  const job=new AbortController();controller.current=job;
  const video=document.createElement('video');video.muted=true;video.playsInline=true;
  try{
   setRunning(true);say('Preparing footage, narration and captions. This may take a few minutes…');
   const r=await fetch('http://127.0.0.1:39793/film',{method:'POST',signal:job.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({brief,provider:provider})});
   if(r.status===403)throw Error('Select one of the approved sample briefs and check the provider connection.');
   if(!r.ok)throw Error('The private preview service is unavailable.');
   const data=await r.json() as {error?:string;rows:Beat[];title:string;theme:Theme;source:string;video:string;voice:string;render?:string;duration:number};
   if(data.error)throw Error(data.error);
   const {rows,title,theme,duration}=data;
   if(!data.source?.trim()||!Array.isArray(rows)||rows.length<2||rows.length>8||rows[rows.length-1].end>duration||!themes.includes(theme)||!(duration>0&&duration<=60)||review(rows,0,0,0).errors.length)throw Error('Scene checks failed.');
   credit(data.source);captions(subtitles(rows));
   const bytes=(s:string,max:number)=>{if(s.length>max)throw Error('Preview too large.');return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
   if(data.render==='vertical-v1'){
    const file=new File([bytes(data.video,44000000)],'first-cut.mp4',{type:'video/mp4'});
    if(await file.slice(4,8).text()!=='ftyp')throw Error('Invalid film. No export created.');
    video.src=URL.createObjectURL(file);
    await new Promise<void>((yes,no)=>{
     const fail=()=>{clearTimeout(id);no(Error('The film did not decode.'))};
     const id=setTimeout(fail,12000);
     video.onerror=fail;video.onloadeddata=()=>{clearTimeout(id);yes()};video.load();
    });
    if(job.signal.aborted||video.videoWidth!==720||video.videoHeight!==1280||!Number.isFinite(video.duration)||Math.abs(video.duration-duration)>.10)throw Error('Incomplete portrait film.');
    keep({file,rows,title,duration,source:data.source});
    show(URL.createObjectURL(file));say('First cut ready. Check the captions against the picture and voice.');return;
   }
   const voice=await new OfflineAudioContext(1,1,24000).decodeAudioData(bytes(data.voice,4000000).buffer);
   video.src=URL.createObjectURL(new Blob([bytes(data.video,26000000)],{type:'video/mp4'}));
   await new Promise<void>((resolve,reject)=>{
    const fail=()=>{clearTimeout(timer);reject(Error('Footage could not be decoded.'))};
    const timer=setTimeout(fail,12000);
    video.onloadeddata=()=>{clearTimeout(timer);resolve()};video.onerror=fail;video.load();
   });
   if(job.signal.aborted||voice.duration>duration||video.duration+.03<duration)throw Error('Incomplete preview.');
   const file=await playStory(canvas.current,{title,theme,rows,duration,photos:[]},video,voice,true,job.signal,t=>say('Rendering preview · '+Math.min(100,Math.floor(t*100/duration))+'%'));
   if(!file)throw Error('Recording did not finish.');
   keep({file,rows,title,duration,source:data.source});show(URL.createObjectURL(file));say('Private first cut. Check the footage, voice and captions before sharing.');
  }catch(e){say(job.signal.aborted?'Stopped waiting. Processing may finish locally. Your attempt stays reserved.':(e as Error).message)}
  finally{setRunning(false);video.pause();URL.revokeObjectURL(video.src);video.removeAttribute('src');video.load()}
 }
 return <section aria-label="Brief to film" className="firstFilm">
 <h2>Make a first cut from an idea</h2>
 <p>Private test with sample briefs only. One attempt per brief in this run. Keep this tab open. If a suitable silent clip cannot be found, the film will stop.</p>
 {examples.length>0&&<label>Choose a sample<select disabled={!!status} value={examples.includes(brief)?brief:''} onChange={e=>{set(e.target.value);consent(false)}}>
 <option value="">Select an idea</option>{examples.map(x=><option key={x} value={x}>{x.split(':')[0]}</option>)}</select></label>}
 <label>Your brief<textarea rows={4} maxLength={400} value={brief} disabled={!!status} onChange={e=>set(e.target.value)}/></label>
 <label><input type="checkbox" checked={ok} disabled={!!status} onChange={e=>consent(e.target.checked)}/> Send this sample, stock tags, transcript and automated review notes to OpenAI for planning, writing, AI narration and critique, and search {({pexels:'Pexels',pixabay:'Pixabay',commons:'Wikimedia Commons'})[provider]} using topic keywords. The footage stays local. This test saves results locally for review.</label>
 {brief&&examples.length>0&&!examples.includes(brief)&&<p role="alert">This private test accepts the example text only. Choose a sample or use the manual editor below.</p>}
 <button disabled={!ok||!brief.trim()||!!status||(examples.length>0&&!examples.includes(brief))} onClick={create}>Make my first cut</button>
 <p role="status">{status}</p>
 {running&&<button onClick={()=>controller.current?.abort()}>Stop waiting</button>}
 <canvas style={{display:running&&provider!=='pixabay'?"block":"none",maxWidth:"100%"}} ref={canvas} width={720} height={1280} aria-label="Rendering canvas"/>
 {url&&<><video ref={player} style={{maxWidth:'100%',maxHeight:'70vh'}} src={url} controls playsInline/><a href={url} download={cut?.file.name}>Save first cut</a>
 <details><summary>Review each scene</summary><p>Jump to a line to check the voice and picture. Use the video controls to play from there.</p><ol>{cut?.rows.map((r,i)=><li key={i}><button type='button' onClick={()=>{const v=player.current;if(!v)return;v.pause();v.currentTime=r.start;v.focus()}}>{r.start.toFixed(1)} s · {r.heading}</button><p>{r.text}</p></li>)}</ol>{cut&&<button type='button' onClick={()=>download(new Blob([reviewSheet(cut.rows,source)],{type:'text/plain;charset=utf-8'}),'review-sheet.txt')}>Save review sheet</button>}</details><p style={{overflowWrap:'anywhere'}}>{source}</p><details><summary>Timed captions</summary><pre style={{whiteSpace:'pre-wrap'}}>{srt}</pre></details>{cut&&<Handoff cut={cut}/>}</>}
 </section>
}
