import type {Dispatch} from "react";
import {useState,useRef,useEffect} from "react";
import {type Mode} from "./producerPolicy";

const labels=["Duration","Voice and accent","Typography and motion","Story structure","Visual style","Closing invitation"] as const;
type Entry={mode:Mode;notes:string[]};
const clean=()=>labels.map(()=>"");
export function SeriesDefaults({mode,change,closing,workspace}:{workspace?:{actor:string;id:string};mode:Mode;change:Dispatch<Mode>;closing:Dispatch<string>}){
 const [channel,select]=useState("My channel"),[series,name]=useState("");
 const [saved,save]=useState<Map<string,Entry>>(()=>new Map());
 const [notes,edit]=useState(clean);
 const key=JSON.stringify([channel.trim(),series.trim()]);
 const parent=JSON.stringify([channel.trim(),""]);
 const current=saved.get(key),inherited=current||saved.get(parent);
 const [status,say]=useState("");
 const [revision,version]=useState('');
 const [damaged,flag]=useState(false);
 const [running,wait]=useState(false);
 const task=useRef<AbortController|null>(null);
 useEffect(()=>()=>{task.current?.abort();task.current=null;},[]);
 async function device(op:'save'|'load'|'erase'){
   if(!workspace || task.current)return;
   if(op==='load' && saved.size>0 && !window.confirm("Replace tab defaults with this project’s saved preferences? Your brief stays unchanged."))return;
   if(op==='erase' && !window.confirm("Permanently erase the preference copy for this project in this browser? Your tab choices, brief and media stay unchanged."))return;
   const controller=new AbortController();
   task.current=controller;
   const signal=controller.signal;
   wait(true);say("Checking project access…");
   try{
     const {access}=await import('./device');
     signal.throwIfAborted();
     const store=(await access(workspace.actor,workspace.id)).preferences;
     signal.throwIfAborted();
     if(op==='load'){
       const result=await store.restore();
       if(result && "damaged" in result){
         signal.throwIfAborted();
         flag(true);version(result.revision);
         say("This preference copy could not be opened. Check the project and sign in again. If it is damaged, erase only its saved preferences here. This cannot be undone.");
         return;
       }
       signal.throwIfAborted();
       flag(false);
       if(!result){version('');say("No saved preferences for this project here. Tab defaults are unchanged.");return;}
       save(new Map(result.rows));version(result.revision);clear();
       say("Restored suggestions. Your brief and involvement mode are unchanged.");
     }else{
       const next=op==='erase'?await store.remove(revision,signal):await store.persist(Array.from(saved),revision,signal);
       signal.throwIfAborted();
       if(next==='changed'){say("A different copy exists or was removed. Restore before saving or erasing.");return;}
       if(next==='full'){say("Device preference limit reached. No new copy saved.");return;}
       version(next);
       if(op==='erase'){flag(false);say("Removed saved preferences on this device. Tab choices and media are unchanged.");}
       else say("Encrypted preferences saved on this device. New edits stay in this tab until you save again.");
     }
   }catch{
     if(!signal.aborted)say("Could not confirm this change. Check your sign-in and storage, then restore before retrying. Clearing the project copy removes media too.");
   }finally{
     if(!signal.aborted){task.current=null;wait(false);}
   }
 }
 function clear(){edit(clean());say("");}
 return <details className="briefOptions">
  <summary>My production preferences · {workspace?"this project":"this tab"}</summary>
  <p>Use nicknames. Tab choices disappear when you leave or refresh. Notes guide your choices. Nothing changes the current brief automatically.</p>
  <fieldset disabled={running}><legend>Preferences</legend>
  <label>Channel nickname<input maxLength={40} value={channel} onChange={e=>{select(e.target.value);name("");clear();}}/></label>
  <label>Series nickname (optional)<input maxLength={40} value={series} onChange={e=>{name(e.target.value);clear();}}/></label>
  {inherited&&<div>
    <strong>{current&&series.trim()?"Series":"Channel"} defaults</strong>
    <p>{inherited.mode}</p>
    {inherited.notes.map((n,i)=>n&&<p key={i}>{labels[i]} · {n}</p>)}
    <button type="button" onClick={()=>edit([...inherited.notes])}>Edit these notes</button>
    <button type="button" onClick={()=>change(inherited.mode)}>Use this involvement mode</button>
    {inherited.notes[5]&&<button type="button" onClick={()=>closing(inherited.notes[5])}>Replace my final line with this suggestion</button>}
  </div>}
  {labels.map((label,i)=><label key={label}>{label}<input maxLength={64} value={notes[i]} onChange={e=>edit(notes.map((v,j)=>j===i?e.target.value:v))}/></label>)}
  <button type="button" disabled={!channel.trim()} onClick={()=>{
   save(new Map(saved).set(key,{mode,notes:notes.map(s=>s.trim())}));say("Saved these notes and "+mode+" for this tab.");
  }}>Remember these choices in this tab</button>
  {current&&<button type="button" onClick={()=>{const next=new Map(saved);next.delete(key);save(next);clear();say("Removed this set from this tab.");}}>{workspace?"Reset these tab defaults":"Reset these defaults"}</button>}
  {!!saved.size&&<button type="button" onClick={()=>{save(new Map());clear();say("Tab defaults removed. The current brief is unchanged.");}}>{workspace?"Forget all tab defaults":"Forget all defaults"}</button>}
  {workspace&&<div>
   <strong>Optional device copy for this project</strong>
   <p>First remember choices in this tab. Saving includes every channel and series remembered here, up to 20 sets per project and 20 projects in this browser. It replaces the previous device copy. Sign in and reopen this project in this browser to restore. Nicknames and notes stay encrypted here, outside exports. The access check sends the account and project IDs. Browser clearing or losing project access may make the copy unavailable.</p>
   <button type="button" disabled={damaged || !saved.size || saved.size>20} onClick={()=>device('save')}>Save preferences on this device</button>
   <button type="button" onClick={()=>device('load')}>Restore project preferences</button>
   {revision&&<button type="button" onClick={()=>device('erase')}>Erase project preferences on this device</button>}
   {saved.size>20&&<p>Remove extra sets before saving.</p>}
   <p>Resetting tab choices does not delete the device copy. Restore first to erase the saved preferences separately. Clear project copy under Device media removes both media and preferences, including damaged copies.</p>
  </div>}
  </fieldset>
  <p role="status">{status}</p>
 </details>;
}
