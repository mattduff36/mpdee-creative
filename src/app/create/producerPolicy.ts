import type {CreatorBrief} from "./guidedBrief";
export const modes=["Work with me","You decide","Let me direct"] as const;
export type Mode=typeof modes[number];
export const stages=["Script","Visual direction","Narration","Final review"] as const;
export type Stage=typeof stages[number];
type Issue="search"|"script"|"hook"|"pacing"|"caption"|"speech"|"picture"|"ending"|"quality";
export type Problem={
 mode:Mode; issue:Issue; stage:Stage; repairs:number; spent:number; upperBound:number;
 lane:"owner"|"invited"|"local"; remaining:number;
 identity:boolean; consent:boolean; rights:boolean; facts:boolean; knownReceipt:boolean;
 format:"motion"|"mixed"|"unspecified"; stillVerified:boolean; attemptQueries:string[];
 priorQueries:string[]; matches:string[]; previousMatches:string[];
};
const normal=(q:string)=>q.trim().toLowerCase().replace(/[^a-z0-9 ]/g," ").split(/\s+/).filter(Boolean).sort().join(" ");
export function supervise(p:Problem){
 const hold=(message:string)=>({action:"hold" as const,message});
 if(!p.identity || !p.consent)return hold("Check sign-in and consent before continuing.");
 if(!p.rights || !p.facts)return hold("Verify the rights and disputed facts first.");
 if(!p.knownReceipt)return hold("The previous request may still be active. Check its receipt before retrying.");
 const cap={owner:300000,invited:500000,local:0}[p.lane];
 if(!modes.includes(p.mode)||!stages.includes(p.stage)||!["motion","mixed","unspecified"].includes(p.format)||
 ![cap,p.repairs,p.upperBound,p.spent,p.remaining].every(x=>Number.isSafeInteger(x)&&x>=0)||
 (p.lane!=="local" && p.upperBound===0))return hold("Confirm the cost and settings first.");
 if(p.spent+p.upperBound>cap || p.upperBound>p.remaining)return hold("The repair would exceed the available budget.");
 if(p.repairs>0)return hold("The repair has already been used. Keep the draft for review.");
 const before=new Set(p.priorQueries.map(normal));
 const fresh=p.attemptQueries.filter(q=>{
  const k=normal(q);
  if(!k||before.has(k)||!/^[-a-zA-Z ]{3,44}$/.test(q))return false;
  before.add(k);return true;
 }).slice(0,5);
 const repeated=p.previousMatches.length>0 && p.matches.every(x=>p.previousMatches.includes(x));
 const steps={search:"Change search terms",script:"Check each claim against its source",picture:"Replace the unsupported shot",hook:"Lead with the specific problem",pacing:"Retime the scenes",caption:"Fit the captions to the recorded words",speech:"Match the voice to the approved script",ending:"Answer the opening question",quality:"Refer the evidence for independent review"};
 if(!Object.prototype.hasOwnProperty.call(steps,p.issue)||p.issue==="quality")return hold("Independent review required.");
 let message=steps[p.issue];
 if(p.issue==="search" && (!fresh.length||repeated)){
  if(!p.stillVerified)return {action:"ask" as const,message:"No new verified footage. Supply a clip you own, narrow the subject or keep your draft.",options:["Use my footage","Narrow the subject","Keep draft"]};
  if(p.format!=="mixed")return {action:"ask" as const,message:"A still identifies the place. It cannot show it in motion. Change the brief only if this works for you.",options:["Review the photograph","Use my footage","Narrow the subject","Keep draft"]};
  message="Use the verified still and identify any illustrative footage.";
 }
 return {action:p.mode==="Let me direct"?"approve" as const:"repair" as const,message,
  queries:message===steps.search?fresh:[],upperBound:p.upperBound,recheck:[p.issue,"facts","rights","picture","voice","caption","timing","independent review"]};
}
export function followUp(b:CreatorBrief){
 if(!b.topic.trim()||b.detail.trim())return "";
 if(b.objective==="invite"||/\b(caf[eé]|bakery|salon|restaurant|studio|shop)(?:\s|$)/i.test(b.topic))
  return "What is one thing people can actually get or experience here?";
 if(b.objective==="document")return "Which detail can you verify from your source?";
 return "";
}
export function polish(lines:string[]){
 const revised=lines.map(x=>x.trim().replace(/\s+/g," "));
 if(revised.length!==3||revised.some(s=>!s || s.length>64))return null;
 if(normal(revised[0])===normal(revised[2]))revised[2]="Which detail would you check first?";
 if(!revised.every(x=>x.length<=64&&x.length>0)||new Set(revised.map(normal)).size!==3)return null;
 return revised;
}
