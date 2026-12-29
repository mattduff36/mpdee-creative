import { review } from './packReadings';
export const channels=['YouTube','Instagram','Facebook','TikTok'] as const;
export const purposes=['Teach a skill','Tell a story','Introduce an offer'] as const;
export const blank={series:'', audience:'', channel:'YouTube', purpose:purposes[0] as string, close:''};
export type Series=typeof blank;
export function validSeries(v:unknown): v is Series {
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const r=v as Record<string,unknown>;
 return Object.keys(r).length===5 && Object.entries({series:48,audience:80,channel:20,purpose:30,close:64}).every(([k,n])=>{
  const s=r[k];
  return typeof s==='string'&&s.trim()===s&&s.length<=n&&(k==='close'||s.length>=2)&&!/[\p{C}<>]/u.test(s);
 }) && channels.some(c=>c===r.channel)&&purposes.some(p=>p===r.purpose);
}
export function parseSeries(s:string):Series{
 if(s.length>4096)throw Error('Choose a small Studio series file.');
 let x;
 try{x=JSON.parse(s)}catch{throw Error('Cannot read this series file.')}
 if(!x||x.version!=='studio-series-1'||Object.keys(x).length!==2||!validSeries(x.strategy))throw Error('Choose a Studio series file with valid fields.');
 return x.strategy;
}
export function suggest(files:string[],now:number,channel:string,confirmed:boolean){
 const neutral=(reason:string)=>({reason,focus:'choice' as const});
 if(!files.length)return neutral('Start with a question your audience would ask.');
 if(!confirmed)return neutral('Confirm these posts belong to one account and series with similar format, duration and audience.');
 const rows=review(files,now).filter(x=>x.channel===channel&&x.hours===24);
 if(!rows.length||rows.some(x=>x.state!=='Recorded'))return neutral('Use the same platform and readings within fifteen minutes of day one, recorded in the last thirty days.');
 if(rows.some(x=>x.values[0]===0))return neutral('Check public visibility before changing the story. A recorded zero is not a missing value.');
 if(rows.some(x=>x.values[0]===null||x.values[0]<100||x.values[3]===null))return neutral('Need at least a hundred views and a completion percentage for each post.');
 if(rows.length<3||new Set(rows.map(r=>r.revision)).size!==rows.length||new Set(rows.map(r=>r.posted)).size!==rows.length)
  return neutral('Use at least three distinct versions published at different times.');
 const [latest,...others]=rows.sort((a,b)=>b.posted-a.posted);
 const values=others.map(r=>r.values[3]!).sort((a,b)=>a-b);
 const median=(values[Math.floor(values.length/2)]+values[Math.floor((values.length-1)/2)])/2;
 const last=latest.values[3]!;
 const evidence='Manual day-one completion on '+channel+' · '+last+'% on '+new Date(latest.posted).toISOString().slice(0,10)+' versus '+Number(median.toFixed(4))+'% median across '+others.length+' previous posts. ';
 if(Math.abs(last-median)<5)return neutral(evidence+'Small difference. Choose your opening without assuming a winner.');
 return last<median?{focus:'result' as const,reason:evidence+'Test the result first. This does not establish why viewers left.'}:
  {focus:'question' as const,reason:evidence+'Try a follow-up question. This is a new experiment, not proof of cause.'};
}
