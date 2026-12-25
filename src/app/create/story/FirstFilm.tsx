'use client';
import {useEffect,useRef,useState} from 'react';
import {playStory} from './play';
import {review,subtitles,themes,type Beat,type Theme} from './timeline';

const stock=process.env.NEXT_PUBLIC_FILM_STOCK;
const provider=stock==='pixabay'||stock==='pexels'?stock:'commons';
export default function FirstFilm(){
 const [local,enable]=useState(false),[brief,set]=useState(''),[ok,consent]=useState(false);
 const [running,setRunning]=useState(false);
 const [status,say]=useState(''),[source,credit]=useState(''),[url,show]=useState(''),[srt,captions]=useState('');
 const canvas=useRef<HTMLCanvasElement>(null),controller=useRef<AbortController|null>(null);
 useEffect(()=>{enable(location.origin==='http://127.0.0.1:39792');return ()=>controller.current?.abort()},[]);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 if(!local)return null;
 async function create(){
  if(!ok||!brief.trim()||controller.current||!canvas.current)return;
  const job=new AbortController();controller.current=job;
  const video=document.createElement('video');video.muted=true;video.playsInline=true;
  try{
   setRunning(true);say('Writing the script and searching for reusable footage…');
   const r=await fetch('http://127.0.0.1:39793/film',{method:'POST',signal:job.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({brief,provider:provider})});
   if(!r.ok)throw Error('The private preview service is unavailable.');
   const data=await r.json() as {error?:string;rows:Beat[];title:string;theme:Theme;source:string;video:string;voice:string;duration:number};
   if(data.error)throw Error(data.error);
   const {rows,title,theme,duration}=data;
   if(!themes.includes(theme)||!(duration>0&&duration<=60)||review(rows,0,0,0).errors.length)throw Error('Scene checks failed.');
   credit(data.source);captions(subtitles(rows));
   const bytes=(s:string,max:number)=>{if(s.length>max)throw Error('Preview too large.');return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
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
   show(URL.createObjectURL(file));say('Private first cut. Check the footage, voice and captions before sharing.');
  }catch(e){say(job.signal.aborted?'Stopped on this device. The reserved attempt still counts.':(e as Error).message)}
  finally{setRunning(false);video.pause();URL.revokeObjectURL(video.src);video.removeAttribute('src');video.load()}
 }
 return <section aria-label="Brief to film">
 <h2>Make a first cut from an idea</h2>
 <p>Private test with sample briefs only. One attempt. Keep this tab open. If a suitable silent clip cannot be found, the film will stop.</p>
 <label>Your brief<textarea maxLength={400} value={brief} disabled={!!status} onChange={e=>set(e.target.value)}/></label>
 <label><input type="checkbox" checked={ok} disabled={!!status} onChange={e=>consent(e.target.checked)}/> Send this sample to OpenAI for writing and AI narration, and search {({pexels:'Pexels',pixabay:'Pixabay',commons:'Wikimedia Commons'})[provider]} using topic keywords. This test saves results locally for review.</label>
 <button disabled={!ok||!brief.trim()||!!status} onClick={create}>Make my first cut</button>
 <p role="status">{status}</p>
 {running&&<button onClick={()=>controller.current?.abort()}>Stop preview</button>}
 <canvas style={{display:running?"block":"none",maxWidth:"100%"}} ref={canvas} width={720} height={1280} aria-label="Rendering canvas"/>
 {url&&<><video style={{maxWidth:'100%',maxHeight:'70vh'}} src={url} controls playsInline/><a href={url} download="first-cut">Save first cut</a>
 <p>{source}</p><details><summary>Timed captions</summary><pre style={{whiteSpace:'pre-wrap'}}>{srt}</pre></details></>}
 </section>
}
