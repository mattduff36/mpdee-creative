'use client';
import { useState } from 'react';

export const labels = {
  draft: 'Draft only', manual: 'Manual approval per video',
  semi: 'Semi-automatic after master approval', auto: 'Fully automatic under rules',
};
type Mode = keyof typeof labels;
export type Rule = { mode: Mode; override?: Exclude<Mode,'auto'> };
const modes = Object.keys(labels) as Mode[];
const platforms = ['YouTube','Facebook','Instagram','TikTok'] as const;
type Slot = Rule & { day:string; zone:string; time:string };
export type Preferences = { revision:number; rules:Record<typeof platforms[number],Slot> };
export function Hold(){
  return <p><strong>Publishing off for every destination.</strong> Automatic and semi-automatic
    sends are locked. These preferences only describe a workflow. Nothing will be sent or
    scheduled, even if posting becomes available later. Fresh approval would be required.</p>;
}
const style={width:'100%',minWidth:0,maxWidth:'100%',minHeight:44};
export function Workflow({name,rule={mode:'draft'},set,video=false}:{
  name:string; rule?:Rule; set:(r:Rule)=>void; video?:boolean
}){
  return <>
    <label>{name} workflow
      <select style={style} value={rule.mode} onChange={e=>set({mode:e.target.value as Mode})}>
        {modes.map(m=><option key={m} value={m}>{labels[m]}</option>)}
      </select>
    </label>
    {video && <label>{name} override
      <select style={style} value={rule.override??''} disabled={rule.mode==='draft'}
        onChange={e=>set({mode:rule.mode,override:(e.target.value||undefined) as Rule['override']})}>
        <option value="">Use this workflow</option>
        {modes.slice(0,modes.indexOf(rule.mode)).map(m=><option key={m} value={m}>{labels[m]}</option>)}
      </select>
    </label>}
  </>;
}
export function PublishingSettings({saved,busy,submit}:{
  saved?:Preferences|null; busy:boolean; submit:(body:object)=>void
}){
  const [rules,set]=useState<Preferences['rules']>(()=>saved?.rules??Object.fromEntries(
    platforms.map(name=>[name,{mode:'draft',day:'None',time:'09:00',zone:'Europe/London'}])
  ) as Preferences['rules']);
  const [dirty,edit]=useState(false);
  return <div>
    <h2>Publishing preferences</h2>
    <Hold/>
    <p>@MPDEEStudio · {saved?'Saved revision '+saved.revision:'No preferences saved'}.
      Choose a preferred weekly review time per platform. None leaves the day open.</p>
    {platforms.map(name=>{
      const r=rules[name];
      function change(patch:Partial<Slot>){
        edit(true);
        set(prev=>({...prev,[name]:{...prev[name],...patch}}));
      }
      return <details key={name} style={{paddingBlock:10}}>
        <summary style={{cursor:'pointer',minHeight:44}}>{name} · {labels[r.mode]}{r.day!=='None'?' · '+r.day+' '+r.time+' '+r.zone:''}</summary>
        <div className="fields">
          <Workflow name={name} rule={r} set={change}/>
          <label>{name} day<select style={style} value={r.day} onChange={e=>change({day:e.target.value})}>
            {['None','Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><option key={d}>{d}</option>)}
          </select></label>
          <label>{name} time<input type="time" style={style} value={r.time} onChange={e=>change({time:e.target.value})}/></label>
          <label>{name} time zone<input style={style} maxLength={80} value={r.zone} onChange={e=>change({zone:e.target.value})}/></label>
        </div>
      </details>;
    })}
    <p role="status">{dirty?'Unsaved changes · use a time zone such as Europe/London.':'Planning only'}</p>
    <button disabled={busy||!dirty} onClick={()=>submit({kind:'publishing-preferences',ack:'plan-only',revision:saved?.revision??0,rules})}>
      Save publishing preferences
    </button>
  </div>;
}
