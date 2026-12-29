import {readCards} from "./cards";
import {createHash} from "node:crypto";

// Reviewed material stays on the server until the owner opens a matching result.
// Never infer source approval from a URL, topic keyword or an activity entry.
const source = "https://content.tfl.gov.uk/research-guide-6-disused-underground-stations.pdf";
const original = "1. Art vault? Aldwych hid British Museum artefacts in WWII. 2. Beat the clock! Down Street hosted a War Cabinet meeting at 20 minutes' notice. 3. Buy a station? The War Office bought Brompton Road in 1938. TfL p1 https://content.tfl.gov.uk/research-guide-6-disused-underground-stations.pdf";
const audience = "Curious Londoners";
const stories = [
  {title:"Aldwych", pages:"1",
   hook:"Why would the British Museum need a Tube station?",
   arc:["During the First World War, Aldwych housed treasures from the National Gallery.",
        "In the Second World War, the same station housed British Museum artefacts.",
        "Two wars, two different collections, one station beneath London."],
   direction:"Reveal the first collection, then the second. Echo both."},
  {title:"Down Street", pages:"1",
   hook:"Could you get the War Cabinet into a Tube station in twenty minutes?",
   arc:["Down Street was fitted out as an underground office.",
        "The office even had telephone lines.",
        "The station hosted a War Cabinet meeting at just twenty minutes' notice."],
   direction:"Show the phones. End on the notice."},
  {title:"Brompton Road", pages:"1 and 3",
   hook:"Who would buy a station after the trains stopped?",
   arc:["Brompton Road station closed in July nineteen thirty-four.",
        "Four years later, in nineteen thirty-eight, the station was sold.",
        "The buyer was the War Office."],
   direction:"Contrast closure and sale. Reveal the buyer last."}
];

type Row = {cards?:string;kind:string; status:string; message:string; id:string; payload:string};
const sha = (v:string)=>createHash("sha256").update(v).digest("hex");
export function options(row:Row) {
  if(row.kind!=="research" || row.status!=="completed") return undefined;
  if(row.message!==original)return readCards(row);
  return reviewed(row.id);
}
function reviewed(id:string){
  return stories.map(({title,arc,hook,direction,pages},index)=>{
    const brief = {version:1,title,audience,source,facts:arc.join(" "),opening:hook+" "+direction};
    const choice=index+1;
    const revision=sha(JSON.stringify([id,original,choice,brief,pages]));
    return {researchId:id,choice,revision,brief,hook,arc,pages};
  });
}
export type Story=ReturnType<typeof reviewed>[number] & {checkedOn?:string;rationale?:string};
export function privateDraft(channel:string, story:Story){
  // Stable across retries and repeated research jobs for the same approved brief.
  const h=sha(JSON.stringify(["owner-film",channel,story.brief]));
  const id=[h.slice(0,8),h.slice(8,12),"5"+h.slice(13,16),"a"+h.slice(17,20),h.slice(20,32)].join("-");
  return {id,payload:JSON.stringify(story)};
}
export function ownerRow(row:Row,channel:string): Row & {draft?:Story; stories?:Story[]} {
  if(row.kind!=="research-film") return {...row,stories:options(row)};
  try {
    const story:Story=JSON.parse(row.payload);
    const expected=story.checkedOn ? story : reviewed(story.researchId)[story.choice-1];
    const saved=privateDraft(channel,expected);
    if(/^private-(review|requested|working|held|qc)$/.test(row.status) && saved.id===row.id && saved.payload===row.payload)
      return {...row,payload:expected.brief.title,draft:expected};
  } catch { /* Unrecognised records must never be sent into the generic queue. */ }
  return {...row,payload:"Private brief held for review"};
}
