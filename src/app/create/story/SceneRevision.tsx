import {useState,type Dispatch} from 'react';
import {propose} from './revise';
import type {Beat} from './timeline';

export function Revise({rows,apply}:{rows:Beat[];apply:Dispatch<ReturnType<typeof propose>>}){
  const [request,set]=useState('');
  const [attempt,show]=useState<{base:Beat[],change:ReturnType<typeof propose>}>();
  const [error,warn]=useState('');
  const change=attempt?.base===rows ? attempt.change : undefined;
  const edit=(v:string)=>{set(v);show(undefined);warn('')};
  return <details className="revise">
    <summary>Ask for a scene edit</summary>
    <p>Local commands. Try “Change scene 2 to …”, “Change the ending to …” or use a shortcut. Audio and footage stay unchanged.</p>
    <button type="button" onClick={()=>edit('Make the opening more dramatic')}>Emphasise opening</button>
    <button type="button" onClick={()=>edit('Shorten the ending by 1 second')}>Shorten ending</button>
    <label>Editing instruction<input maxLength={160} value={request} onChange={e=>edit(e.target.value)}/></label>
    <button type="button" disabled={!request.trim()} onClick={()=>{
      try{show({base:rows,change:propose(rows,request)});warn('')}
      catch(e){warn((e as Error).message);show(undefined)}
    }}>Preview change</button>
    {error&&<p role="alert">{error}</p>}
    {change&&<div role="status">
      <strong>Scene {change.index+1}</strong>
      <p>Before · {change.before.text} · ends at {change.before.end}s</p>
      <p>After · {change.after.text} · ends at {change.after.end}s</p>
      {change.after.accent&&!change.before.accent&&<p>Add a moving underline and a stronger caption entrance. Keep the words unchanged.</p>}
      <p>Check the new cut against your narration, credits and post text before exporting again.</p>
      <button type="button" onClick={()=>{apply(change);edit('')}}>Apply revision</button>
      <button type="button" onClick={()=>edit('')}>Discard revision</button>
    </div>}
  </details>
}
