'use client';
import {useEffect,useState,useRef} from 'react';
import type {FilmStatus} from '../TeamFilm';

export type StatusUpdate=(film:FilmStatus|null)=>void;
const labels=['Received','Make & review','Ready'];
const steps={eligible:0,queued:1,working:2,ready:3,held:0,withdrawn:0};
export default function FilmProgress({actor,film,pause,update}:{
 actor:string;film:FilmStatus;pause:boolean;update?:StatusUpdate;
}){
 const [notice,say]=useState('');
 const [observation,setObservation]=useState<{source:FilmStatus;age?:number|null}>();
 const stage=steps[film.state];
 const live=stage===1||stage===2;
 const retry=useRef(0);
 useEffect(()=>{
  if(!live||!update||!actor||!film.requestVersion||pause)return;
  let stale=false,timer=0,interval=30000;
  let pending:AbortController|undefined;
  const visible=()=>document.visibilityState==='visible'&&navigator.onLine;
  function queue(){
   window.clearTimeout(timer);
   if(!stale&&visible()&&!pending)timer=window.setTimeout(refresh,Math.max(interval,retry.current-Date.now()));
  }
  function visibility(){
   pending?.abort();
   if(!navigator.onLine)say('Offline · last confirmed status');
   queue();
  }
  async function refresh(){
   if(stale||!visible()||pending)return;
   const controller=new AbortController();
   pending=controller;
   const fresh=()=>!stale&&!controller.signal.aborted&&visible();
   try{
    const response=await fetch('/api/creator',{cache:'no-store',redirect:'error',credentials:'same-origin',
      signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
    if(!fresh())return;
    if(response.status===401||response.status===403){stale=true;update?.(null);return}
    if(response.status===429){
     const wait=response.headers.get('Retry-After')||'';
     const milliseconds=/^\d+$/.test(wait)?Number(wait)*1000:Date.parse(wait)-Date.now();
     retry.current=Date.now()+Math.max(120000,milliseconds||0);
     if(retry.current-Date.now()>900000){stale=true;say('Automatic checks paused. Return later.');return}
     throw Error();
    }
    if(!response.ok)throw Error();
    const data=await response.json();
    if(!fresh())return;
    if(data.signed!==true||data.actor!==actor){stale=true;update?.(null);return}
    const next:FilmStatus=data.film;
    if(!next||next.requestVersion!==film.requestVersion||next.replacement!==film.replacement||
       !['queued','working','held','ready','withdrawn'].includes(next.state)||
       (film.state==='working'&&next.state==='queued')||
       (next.state!=='withdrawn'&&(next.subject!==film.subject||next.idea!==film.idea))){
     stale=true; say('Request changed. Refresh this page to check it.');return;
    }
    if(next.state==='ready'&&(!next.digest||!/^[0-9a-f]{64}$/.test(next.digest)||
       !Number.isSafeInteger(next.bytes)||!next.bytes||next.bytes<1||!Number.isSafeInteger(next.reads)||next.reads<0))throw Error();
    if(next.state!==film.state){stale=true;say('');update?.(next);return}
    setObservation({source:film,age:next.requestAgeMinutes});
    say('');
   }catch{
    if(fresh())say('Couldn’t check. Showing last confirmed status.');
   }finally{
    pending=undefined;
    interval=Math.min(interval*2,120000);
    queue();
   }
  }
  const events=['online','offline'] as const;
  for(const name of events)window.addEventListener(name,visibility);
  document.addEventListener('visibilitychange',visibility);
  visibility();
  return ()=>{
   stale=true;window.clearTimeout(timer);pending?.abort();
   document.removeEventListener('visibilitychange',visibility);
   for(const name of events)window.removeEventListener(name,visibility);
  };
 },[actor,film,live,pause,update]);
 const minutes=observation?.source===film?observation.age:film.requestAgeMinutes;
 const delayed=live&&typeof minutes==='number'&&Number.isSafeInteger(minutes)&&minutes>=(stage===1?1:8);
 const copy={
  queued:['Request received',film.subject==='original'?'Waiting for a fact check. You can close this page and come back later.':'Waiting for production. You can close this page and come back later.'],
  working:['Making and reviewing your video','We’ll check the footage, narration and captions before delivery.'],
  ready:['Your video is ready','Open your private video to check it and download a copy.'],
  held:['Production on hold','We couldn’t confirm a finished video. No need to submit again. Check back here or contact Studio through Privacy.'],
  withdrawn:['Request removed','Your pilot request is closed.'],
  eligible:['','']
 }[film.state];
 return <div className="filmProgress">
  <div className="stageTop"><span>{stage?'Step '+stage+' of 3':'Film status'}</span>
   {live&&!pause&&update&&film.requestVersion&&!notice&&<span>Updates automatically</span>}</div>
  <div aria-live="polite" aria-atomic="true"><h2>{copy[0]}</h2><p>{copy[1]}</p>{delayed&&<p data-delay>At last check, {minutes} {minutes===1?'minute':'minutes'} had passed since your request. {stage===1?'Production has not started yet.':'Your video is still being prepared.'} There is no need to submit again.</p>}{live&&notice&&<p>{notice}</p>}</div>
  {!!stage&&<ol aria-label="Film progress">{labels.map((label,i)=>
    <li key={label} aria-current={stage===i+1?'step':undefined} className={stage===3||i+1<stage?'done':stage===i+1?'current':''}>
      <span aria-hidden="true">{stage===3||i+1<stage?'✓':i+1}</span>{label}
    </li>)}</ol>}
 </div>
}
