import {useEffect, useRef, useState} from 'react';
import {validBrief} from '../briefLimit';
import {guidedProject, type CreatorBrief} from './guidedBrief';
import {modes,type Mode} from './producerPolicy';
import {destinations,formats,type Project} from './local';

type State = {brief:CreatorBrief; active:number; hook:string; ending:string; scope:'motion'|'mixed'|'unspecified';mode:Mode;show:boolean;applied:boolean};
const key='studio.guest.text.v1';
const lifetime=2*60*60*1000;
function valid(v:unknown,n:number):v is string {return typeof v==='string' && v.length<=n;}
export function readGuest(raw:string, now:number): State & {project?:Partial<Project>} {
 if(raw.length>12000) throw Error();
 const x=JSON.parse(raw);
 const b=x.brief;
 if(x.v!==1||!Number.isSafeInteger(x.at)||now<x.at||now-x.at>=lifetime||
 (b.seconds!==undefined&&![12,15,18].includes(b.seconds))||!valid(b.topic,1000)||!validBrief(b.topic)||!valid(b.audience,80)||!valid(b.detail,64)||
 !['teach','document','invite'].includes(b.objective)||!['short','medium','long'].includes(b.time)||
 !['text','voice','footage'].includes(b.production)||!valid(x.hook,64)||!valid(x.ending,64)||
 ![0,1,2].includes(x.active)||!modes.includes(x.mode)||typeof x.show!=='boolean'||
 !['motion','mixed','unspecified'].includes(x.scope)||(b.production==='footage'&&x.scope!=='motion'))throw Error();
 const {topic,audience,detail,objective,time,production}=b;
 const brief={topic,audience,detail,objective,time,production,...(b.seconds?{seconds:b.seconds}:{})};
 const {active,hook,ending,scope,mode,show}=x;
 const a=x.edit;
 let project:Partial<Project>|undefined;
 if(a){
   if(scope!=='unspecified'||!valid(a.title,64)||!valid(a.idea,64)||!Array.isArray(a.words)||a.words.length!==3||
     !a.words.every((w:unknown)=>valid(w,64))||!Object.prototype.hasOwnProperty.call(formats,a.ratio)||!destinations.includes(a.network))throw Error();
   const generated=guidedProject(brief,active,hook,ending);
   if(!generated)throw Error();
   const {title,idea,words,ratio,network}=a;
   const notes=Object.fromEntries(destinations.map(k=>[k,[title,...words].join('\n')])) as Project['notes'];
   project={...generated,title,idea,words,ratio,network,notes};
 }
 return {brief,active,hook,ending,scope,mode,show,applied:!!project,project};
}

export function GuestMemory({data,current,offer,resume}:{data:State;current:Project;offer:(pending:boolean)=>void;resume:(d:ReturnType<typeof readGuest>)=>void}){
 const resumeButton=useRef<HTMLButtonElement>(null);
 const [saving,enable]=useState(false);
 const [available,found]=useState(false);
 const [message,status]=useState('');
 const {title,idea,words,network,ratio}=current;
 const edit=data.applied&&data.scope==='unspecified'&&current.style==='Explainer'&&!current.source?{title,idea,words,network,ratio}:undefined;
 const plain=JSON.stringify({...data,edit});
 function clear(){
  enable(false);
  try{sessionStorage.removeItem(key);found(false);offer(false);status('Tab copy removed.');}
  catch{status('Could not remove this tab copy. Clear site data before sharing this device.');}
 }
 useEffect(()=>{
  try{
   const raw=sessionStorage.getItem(key);
   if(raw){readGuest(raw,Date.now());found(true);offer(true);}
  }catch{
   try{sessionStorage.removeItem(key);}catch{}
   status('Tab storage unavailable or draft expired. Keep your own copy.');
  }
 },[offer]);
 useEffect(()=>{
  // Only surface an actual refresh offer. Respect links, history and intervening user input.
  if(!available||(location.hash&&location.hash!=='#studio-idea')||
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type!=='reload')return;
  let frame=0;
  const events=['pointerdown','wheel','touchstart','keydown','input','focusin','hashchange','popstate'];
  function cancel(){
   cancelAnimationFrame(frame);
   window.removeEventListener('pageshow',schedule);
   events.forEach(name=>window.removeEventListener(name,cancel,true));
  }
  function schedule(){
   frame=requestAnimationFrame(()=>{
    cancel();
    const button=resumeButton.current;
    if(!button||(location.hash&&location.hash!=='#studio-idea')||document.activeElement!==document.body||!button.getClientRects().length)return;
    const rect=button.getBoundingClientRect();
    const viewport=window.visualViewport;
    const top=viewport?.offsetTop??0;
    if(rect.top<top+48||rect.bottom>top+(viewport?.height??innerHeight)-16)
     button.scrollIntoView({block:'center',behavior:'instant'});
   });
  }
  events.forEach(name=>window.addEventListener(name,cancel,{capture:true,passive:true}));
  if(document.readyState==='complete')schedule();
  else window.addEventListener('pageshow',schedule,{once:true});
  return cancel;
 },[available]);
 useEffect(()=>{
  if(!saving)return;
  try{
    const raw=JSON.stringify({...JSON.parse(plain),at:Date.now(),v:1});
    readGuest(raw,Date.now());
    sessionStorage.setItem(key,raw);
    status('Text saved in this tab. Rights must be checked again after refresh.');
  }catch{
    enable(false);
    try{sessionStorage.removeItem(key);}catch{}
    status('Changes not saved. Check the brief length and browser storage.');
  }
 },[saving,plain]);
 useEffect(()=>{
  if(!saving&&!available)return;
  let timer:number|undefined;
  function expire(){
   window.clearTimeout(timer);
   try{
    const raw=sessionStorage.getItem(key)||'';
    readGuest(raw,Date.now());
    timer=window.setTimeout(expire,Math.max(1,JSON.parse(raw).at+lifetime-Date.now()));
   }catch{
    enable(false);found(false);offer(false);
    try{sessionStorage.removeItem(key);status('Tab copy expired or unavailable. Choose Remember text to save again.');}
    catch{status('Cannot access tab storage. Clear site data before sharing this device.');}
   }
  }
  expire();
  document.addEventListener('visibilitychange',expire);
  return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',expire);};
 },[saving,available,plain,offer]);
 function load(){
  try{
   const x=readGuest(sessionStorage.getItem(key)||'',Date.now());
   resume(x);found(false);offer(false);enable(true);
  }catch{clear();status('Unable to restore this copy. It may have expired.');}
 }
 return <div className="tabMemory">
   {available?<><strong>Saved text available in this tab</strong>
   <button ref={data.brief.topic?null:resumeButton} type="button" onClick={load}>{data.brief.topic?'Replace this plan with saved text':'Resume saved text'}</button>
   <button type="button" onClick={clear}>Discard tab copy</button></>:
   <label><input type="checkbox" checked={saving} disabled={!saving&&!validBrief(data.brief.topic)}
      onChange={e=>e.target.checked?enable(true):clear()}/> Remember text through refresh</label>}
   <small>Unencrypted text in this tab. Resume within two hours of editing. Private devices only. No files, approvals or cloud sync.</small>
   <small role="status">{message}</small>
 </div>;
}
