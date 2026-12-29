"use client";
import {useRef,useState} from "react";
import type {Story} from "../api/studio/research";
import {save} from "./OwnerLab";

function Beats({story:s}:{story:Story}) {
  return <>
    {s.arc.map((line,i)=><p key={i}><strong>{["Setup","Development","Ending"][i]}</strong> {line}</p>)}
    <a href={s.brief.source} target="_blank" rel="noopener noreferrer" style={{textDecoration:"underline",display:"inline-block",paddingBlock:12}}>{s.checkedOn ? new URL(s.brief.source).hostname+" · "+s.pages+" · reviewed "+s.checkedOn : "TfL archive · "+(s.pages==="1"?"page ":"pages ")+s.pages} ↗</a>
  </>;
}

export function StoryChoice({story:s,busy,saved,submit}:{story:Story;busy:boolean;saved:boolean;submit:(body:object)=>Promise<void>}) {
  const [open,setOpen]=useState(false);
  const lock=useRef(false);
  const button=useRef<HTMLButtonElement>(null);
  const title=s.brief.title;
  return <div style={{marginBlock:12}}>
    <strong>{s.hook}</strong>
    <p>Visual · {s.brief.opening.slice(s.hook.length).trim()}</p>
    {s.rationale && <><p><strong>Why this rank</strong> {s.rationale}</p><small>{s.brief.audience} · Editorial estimate, audience response unknown. Target 30–45s · about {Math.round([s.hook,...s.arc].join(" ").trim().split(/\s+/).length/2.25)}s at 135 words per minute before pauses.</small></>}
    {saved?<p role="status">Private brief saved for {title}. See the production list.</p>:<>
    <button type="button" ref={button} aria-expanded={open} aria-label={"Create video for "+title}
      onClick={()=>setOpen(!open)}>Create video</button>
    {open && <section aria-label={"Private video for "+title} style={{paddingInlineStart:10,borderLeft:"3px solid var(--edge)"}}>
      <h4>{title} · private review</h4>
      <Beats story={s}/>
      <p>Save this brief, then request private production from the saved card. The operator checks sources, rights and budget before rendering. Nothing posts automatically.</p>
      <button type="button" disabled={busy} className="primary" onClick={async()=>{
        if(lock.current)return;
        lock.current=true;
        try {await submit({kind:"research-film",researchId:s.researchId,choice:s.choice,revision:s.revision});}
        finally {lock.current=false;}
      }}>Save private brief for {title}</button>
      <button type="button" disabled={busy} onClick={()=>{setOpen(false);button.current?.focus()}}>Cancel</button>
    </section>}
    </>}
  </div>;
}
export function PrivateFilm({story:s,id,status,reason,paused,busy,submit}:{reason?:string;story:Story;id:string;status:string;paused:boolean;busy:boolean;submit:(body:object)=>Promise<void>}) {
  const [confirm,show]=useState(false);
  const lock=useRef(false);
  const label=s.brief.title;
  const reasons=new Map([
    ["no-match","Footage held. The clips did not establish the subject reliably. Review a new source before another attempt."],
    ["no-new-shots","Footage held. A second search produced no new clips. A different source is needed."],
    ["editorial","The story or shot review did not pass. The operator must check the evidence."],
    ["technical","The export or media checks did not pass. No film has been released."],
    ["accounting","Production stopped for a cost check. Do not resubmit while charges are being reconciled."],
  ]);
  const states:Record<string,string>={
    "private-requested":"Requested. Waiting for the owner operator. No render confirmed.",
    "private-working":"Claimed by the operator. Production and quality checks are pending.",
    "private-held":reasons.get(reason??"")??"Held for review. Check the operator receipt before taking further action.",
    "private-qc":"Technical checks passed. Independent editorial and rights review still required.",
  };
  return <div><strong>{s.hook}</strong><Beats story={s}/>
    {status==="private-review"?<>
      <p>Private owner workflow. Up to US$0.30 per film from existing credits. Includes any correction. No automatic publication.</p>
      {paused?<p>Production is paused.</p>:!confirm?
        <button type="button" onClick={()=>show(true)}>Request private production for {label}</button>:
        <div>
          <p>Send {label} to the supervised production team? A failed check can still use credits. You cannot recall a submitted request here.</p>
          <button className="primary" type="button" disabled={busy} onClick={async()=>{
            if(lock.current)return;
            lock.current=true;
            try {await submit({kind:"request-owner-film",id,revision:s.revision});}
            finally {lock.current=false;show(false);}
          }}>Confirm private request for {label}</button>
          <button type="button" disabled={busy} onClick={()=>show(false)}>Cancel request</button>
        </div>}
    </>:<p role="status">{states[status] || "Check private status before continuing."}</p>}
    <button type="button" onClick={()=>save("owner-"+s.brief.title.toLowerCase().replace(/ /g,"-"),s.brief)}>Download private brief for {s.brief.title}</button>
  </div>;
}
