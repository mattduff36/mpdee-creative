import {useEffect,useRef,useState,type Dispatch} from 'react';
import {pace} from './timingAnalysis';

export function ReferencePace({change,value}:{value?:12|15|18;change:Dispatch<12|15|18|undefined>}){
 const active=useRef<AbortController|null>(null);
 const [consent,allow]=useState(false),[busy,working]=useState(false);
 const [note,say]=useState('');
 useEffect(()=>()=>active.current?.abort(),[]);
 function reset(){active.current?.abort();active.current=null;working(false);say('');change(undefined)}
 async function analyse(input:HTMLInputElement){
  const f=input.files?.[0];input.value='';
  if(!f||!consent)return;
  reset();const run=new AbortController();active.current=run;working(true);
  try{
   const result=await pace(f,run.signal);
   if(!run.signal.aborted)say(result.seconds+'s reference · '+result.changes+' strong visual changes. '+(result.suggested?'Try '+result.suggested+' seconds for three scenes.':'Too few changes to recommend a speed.')+' Camera movement and lighting can affect this estimate.');
  }catch{if(!run.signal.aborted)say('Cannot analyse this file here. Try a supported MP4 within the limits or use the usual timing.')}
  finally{if(active.current===run){working(false);active.current=null}}
 }
 return <details className="briefOptions"><summary>Learn the pace of a reference</summary>
 <p>Use a video you have permission to analyse. This browser samples two small frames per second to estimate visual changes. No upload, audio analysis or footage reuse.</p>
 <label><input type="checkbox" checked={consent} onChange={e=>{reset();allow(e.target.checked)}}/> I have permission for this local analysis.</label>
 <label>Reference MP4 · 3–60 seconds, up to 16 MiB and 1080p<input type="file" accept="video/mp4" disabled={!consent||busy} onChange={e=>void analyse(e.currentTarget)}/></label>
 <p role="status">{busy?'Checking the reference locally…':note}</p>
 {busy?<button type="button" onClick={reset}>Cancel analysis</button>:<label>Length for this illustrated draft<select value={value??0} onChange={e=>{
  const n=Number(e.target.value);change(n===12||n===15||n===18?n:undefined);
 }}><option value={0}>Usual timing</option><option value={12}>12 seconds</option><option value={15}>15 seconds</option><option value={18}>18 seconds</option></select></label>}
 <button type="button" onClick={()=>{reset();allow(false)}}>Forget estimate and reset timing</button>
 <small>Choose a length to apply it. Only timing goes into your text plan. Review the scenes again if you change it.</small>
 </details>
}
