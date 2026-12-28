"use client";
import {useRef,useState} from "react";
import type {Story} from "../api/studio/research";
import {save} from "./OwnerLab";

function Beats({story:s}:{story:Story}) {
  return <>
    {s.arc.map((line,i)=><p key={i}><strong>{["Setup","Development","Ending"][i]}</strong> {line}</p>)}
    <a href={s.brief.source} target="_blank" rel="noopener noreferrer" style={{textDecoration:"underline",display:"inline-block",paddingBlock:12}}>TfL archive · {s.pages==="1"?"page":"pages"} {s.pages} ↗</a>
  </>;
}

export function StoryChoice({story:s,busy,saved,submit}:{story:Story;busy:boolean;saved:boolean;submit:(body:object)=>Promise<void>}) {
  const [open,setOpen]=useState(false);
  const lock=useRef(false);
  const button=useRef<HTMLButtonElement>(null);
  const title=s.brief.title;
  return <div style={{marginBlock:12}}>
    <strong>{s.hook}</strong>
    <p>{s.brief.opening.slice(s.hook.length).trim()}</p>
    {saved?<p role="status">Private brief saved for {title}. See the production list.</p>:<>
    <button type="button" ref={button} aria-expanded={open} aria-label={"Create video for "+title}
      onClick={()=>setOpen(!open)}>Create video</button>
    {open && <section aria-label={"Private video for "+title} style={{paddingInlineStart:10,borderLeft:"3px solid var(--edge)"}}>
      <h4>{title} · private review</h4>
      <Beats story={s}/>
      <p>Save this brief to Production, then download it for workstation review. Rendering needs separate owner approval and available budget. Nothing posts automatically.</p>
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
export function PrivateFilm({story:s}:{story:Story}) {
  return <div><strong>{s.hook}</strong><Beats story={s}/>
    <p>Awaiting workstation review. Check source, footage rights and budget before rendering. Private only.</p>
    <button type="button" onClick={()=>save("owner-"+s.brief.title.toLowerCase().replace(/ /g,"-"),s.brief)}>Download private brief for {s.brief.title}</button>
  </div>;
}
