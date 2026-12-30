import type {Dispatch} from "react";
import {useState} from "react";
import {type CreatorBrief} from "./guidedBrief";
import {modes,stages,type Mode,supervise,polish} from "./producerPolicy";
export function Modes({mode,setMode}:{mode:Mode;setMode:Dispatch<Mode>}){
 return <label>How involved would you like to be?
  <select value={mode} onChange={e=>setMode(e.target.value as Mode)}>{modes.map(x=><option key={x}>{x}</option>)}</select>
  <small>{mode==="Let me direct"?"Approve each part before applying the draft.":mode==="You decide"?"Use the recommended direction. Your limits still apply.":"Review the suggestion and change what matters."}</small>
 </label>;
}
type Scope="motion"|"mixed"|"unspecified";
type Props={simple?:boolean;scope:Scope;setScope:Dispatch<Scope>;brief:CreatorBrief;mode:Mode;words:string[];setClose:Dispatch<string>;apply:()=>void};
export function ProducerReview({simple,scope,setScope,brief,mode,words,setClose,apply}:Props){
 const [index,advance]=useState(0);
 const [kept,keep]=useState(false);
 const [applied,done]=useState(false);
 const [choice,choose]=useState("");

 const repaired=polish(words);
 const suggestion=!!repaired&&repaired[2]!==words[2];
 const strategy=supervise({mode,issue:"search",stage:"Visual direction",repairs:0,spent:0,upperBound:0,lane:"local",remaining:0,identity:true,consent:true,rights:true,facts:true,knownReceipt:true,format:scope,stillVerified:false,attemptQueries:[],priorQueries:[],matches:[],previousMatches:[]});
 const needsAsset=scope!=="unspecified";
 const material=needsAsset && choice!=="outline";
 const descriptions=[words.join(" / "),scope==="motion"?"Exact footage required. This is a text plan only.":scope==="mixed"?"Bring your cleared photos and contextual clips. Text plan only.":"Silent illustrated starter with editable text.",brief.production==="voice"?"Your own recording will be needed. The initial preview is silent.":"No automatic voice generation for this draft.","Check the facts and media rights. Applying this plan does not authorise publication."];
 return <div className="guidedSummary">
  {simple && !needsAsset && mode!=="Let me direct" && <p>Check the wording and facts. You can still edit the video before downloading.</p>}
  <details open={!simple || needsAsset || mode==="Let me direct"}><summary>Production options</summary>
  <strong>Producer review</strong>
  <small>Local planning · $0 · no credits reserved. No footage or facts verified here.</small>
  <label>Visual requirement
    <select value={scope} onChange={e=>{setScope(e.target.value as typeof scope);choose("");advance(0);done(false);}}>
      {brief.production!=="footage"&&<option value="unspecified">Illustrated text starter</option>}
      <option value="motion">Must show the actual subject in motion</option>
      <option value="mixed">Documentary with stills and footage</option>
    </select>
  </label>
  </details>
  {kept?<><p role="status">Plan paused. Enable Remember text before refreshing. Closing this tab can lose edits.</p>
    <button type="button" onClick={()=>keep(false)}>Resume this plan</button></>:<>
   {material&&<div>
    <p>{strategy.message}</p>
    <p>{scope==="motion"?"A photograph cannot meet the motion requirement.":"Use a dated image to identify the place and distinguish present-day context from historical evidence."}</p>
    <button type="button" onClick={()=>choose("outline")}>Keep the requirement and prepare text only</button>
    <a href="/create#sourceHeading" target="_blank" rel="noopener noreferrer">Bring my own footage</a>
    <small>Opens the full editor in another tab. Your plan stays here. Save the outline first if you want to copy your lines across.</small>
    <button type="button" onClick={()=>document.getElementById("producer-topic")?.focus()}>Narrow the topic</button>
   </div>}
   {needsAsset&&!material&&<p role="status">Text plan only. Your requirement is preserved in the outline. No illustrated video will replace it.</p>}
   {!repaired&&<p role="alert">Two scenes repeat the same idea. Edit the opening or final line before applying.</p>}
   {suggestion&&<div><p>Your closing line repeats the opening. Try “{repaired[2]}”</p><button type="button" onClick={()=>setClose(repaired[2])}>Use this ending</button></div>}
   {!material&&repaired&&mode==="Let me direct"&&index<stages.length&&<>
     <p role="status">{index+1} of {stages.length} · {stages[index]}</p>
     <p>{descriptions[index]}</p>
     <button type="button" onClick={()=>advance(index+1)}>Approve {stages[index].toLowerCase()}</button>
   </>}
   {!material && repaired && (mode!=="Let me direct" || index===stages.length) &&
    (needsAsset?<button type="button" onClick={()=>{
     const body=[brief.topic,descriptions[1],descriptions[2],...words].join("\n");
     const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([body],{type:"text/plain"}));a.download="production-outline.txt";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    }}>Save text outline with visual requirements</button>:
    <button type="button" className="primary" disabled={applied} onClick={()=>{done(true);apply();}}>Use this direction in my video</button>)}
   {applied?<p role="status">Applied once. Check your scenes below.</p>:<button type="button" onClick={()=>keep(true)}>Pause this plan</button>}
  </>}
 </div>;
}
