import type {Dispatch} from "react";
import {useState} from "react";
import {type Mode} from "./producerPolicy";

const labels=["Duration","Voice and accent","Typography and motion","Story structure","Visual style","Closing invitation"] as const;
type Entry={mode:Mode;notes:string[]};
const clean=()=>labels.map(()=>"");
export function SeriesDefaults({mode,change,closing}:{mode:Mode;change:Dispatch<Mode>;closing:Dispatch<string>}){
 const [channel,select]=useState("My channel"),[series,name]=useState("");
 const [saved,save]=useState<Map<string,Entry>>(()=>new Map());
 const [notes,edit]=useState(clean);
 const key=JSON.stringify([channel.trim(),series.trim()]);
 const parent=JSON.stringify([channel.trim(),""]);
 const current=saved.get(key),inherited=current||saved.get(parent);
 const [status,say]=useState("");
 function clear(){edit(clean());say("");}
 return <details className="briefOptions">
  <summary>My production preferences · this tab</summary>
  <p>Use nicknames. Kept in this editor until you leave or refresh. Notes guide your choices. Nothing changes the current brief automatically.</p>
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
  {current&&<button type="button" onClick={()=>{const next=new Map(saved);next.delete(key);save(next);clear();say("Removed this set of defaults.");}}>Reset these defaults</button>}
  {!!saved.size&&<button type="button" onClick={()=>{save(new Map());clear();say("All saved defaults removed. The current brief is unchanged.");}}>Forget all defaults</button>}
  <p role="status">{status}</p>
 </details>;
}
