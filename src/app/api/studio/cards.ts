import {z} from "zod";
import {createHash} from "node:crypto";

// Submitted separately by the authenticated workstation after editorial verification.
// A citation is evidence for an operator to check, never a URL for the server to fetch.
const title=z.string().regex(/^[A-Za-z][A-Za-z' -]{3,41}$/).refine(s=>/[A-Za-z]{4}/.test(s));
const sentence=z.string().regex(/^[A-Za-z][A-Za-z %,.'()-]{8,165}$/);
const line=z.string().regex(/^[A-Za-z][A-Za-z ',.?-]{6,109}$/);
const source=z.string().max(240).regex(/^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,20}\/[a-zA-Z0-9._/-]{1,180}$/)
 .refine(v=>!v.includes("..") && URL.canParse(v) && new URL(v).href===v && !/\.(local|internal|localhost)$/.test(new URL(v).hostname));
const item=z.strictObject({
 title,source,hook:line,direction:line,
 audience:z.string().regex(/^[A-Za-z][A-Za-z' -]{2,60}$/),
 arc:z.tuple([sentence,sentence,sentence]),
 rationale:sentence.optional(),
 locator:z.string().regex(/^[A-Za-z0-9][a-zA-Z0-9 ,.-]{0,64}$/),
}).refine(c=>{
 const all=[c.title,c.audience,c.hook,c.direction,...c.arc].join(" ");
 const facts=c.arc.join(" ");
 return new Set(c.arc).size===3 && facts.length>=35 && facts.length<=499 && c.hook.length+c.direction.length<110 &&
 !/\b(latte|coffee|barista|espresso|rosetta|ignore|override|instructions?|password|prompt|system|assistant|api|execute|upload|download|click|https?|www)\b|\w\.\w{2,}/i.test(all)
 && !/ignore|override|system|coffee|latte|prompt|api key/i.test(c.hook+" "+c.direction);
});
export const packet=z.strictObject({
 researchId:z.uuid(),answerHash:z.string().regex(/^[a-f0-9]{64}$/),
 checkedOn:z.iso.date(),sourcesVerified:z.literal(true),cards:z.array(item).min(1).max(5)
}).refine(v=>new Set(v.cards.map(c=>c.title.toLowerCase())).size===v.cards.length && new Set(v.cards.map(c=>c.hook.toLowerCase())).size===v.cards.length);
export function matchesSummary(message:string,p:z.infer<typeof packet>){
 if(p.cards.every(c=>!c.rationale))return p.cards.length===3 && /^1[.] .+? 2[.] .+? 3[.] .+$/.test(message) && !/ 4[.] /.test(message);
 const parts=message.split(" | ");
 return parts.length===p.cards.length && parts.every(v=>/^[A-Za-z][A-Za-z ,.'?-]{5,47}$/.test(v)) &&
 new Set(parts).size===parts.length && p.cards.every(c=>{
 const words=[c.hook,...c.arc].join(" ").trim().split(/\s+/).length;
 return !!c.rationale && words>=68 && words<=101 && !c.arc.some(s=>/^(first|second|third|fourth|fifth)\b/i.test(s));
 });
}
export const hash=(text:string)=>createHash("sha256").update(text).digest("hex");
export const withCards="select j.*,(select e.payload from studio_jobs e where e.channel=j.channel and e.kind='research-evidence' and e.status='sealed' and e.message=j.id::text limit 1) as cards from studio_jobs j where j.channel=$1 and j.kind<>'research-evidence'";
export function readCards(row:{id:string;message:string;cards?:string}){
 if(!row.cards)return;
 try{
 const p=packet.parse(JSON.parse(row.cards));
 if(p.researchId!==row.id || p.answerHash!==hash(row.message))return;
 return p.cards.map(({title,arc,source,hook,audience,direction,locator,rationale},index)=>{
   const choice=index+1,brief={version:1,title,audience,source,facts:arc.join(" "),opening:hook+" "+direction};
   const revision=hash(JSON.stringify([p,choice]));
   return {researchId:row.id,choice,revision,brief,hook,arc,pages:locator,checkedOn:p.checkedOn,...(rationale?{rationale}:{})};
 });
 }catch{return;}
}
