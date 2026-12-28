import {storyboard,validate,type Beat} from './timeline';
import {destinations,type Network} from '../local';

export const handoffKey='mpdee.story.seed.v1';
export function seed(text:string,now:number){
  if(!text||text.length>4096)throw Error('No handoff.');
  const v=JSON.parse(text);
  if(typeof v?.title!=='string'||!v.title.trim()||v.title.length>44||
    !Array.isArray(v.words)||v.words.length!==3||v.words.some((x:unknown)=>typeof x!=='string'||x.length>64||!x.trim()||/[\r\n]/.test(x))||
    !destinations.includes(v.network)||!Number.isSafeInteger(v.at)||v.at>now||now-v.at>300000)throw Error('Expired or invalid handoff.');
  return {rows:storyboard(v.words.join('\n')),title:v.title as string,network:v.network as Network};
}
export function retime(input:string,target:number):Beat[]{
 if(input.includes('-->'))throw Error('Keep imported caption times. Use plain lines for a new estimate.');
 if(![24,36,60].includes(target))throw Error('Choose a supported length.');
 const rows=storyboard(input);
 if(rows.length<4)throw Error('Add a concrete example or step on a new line before extending the story.');
 const weights=rows.map(r=>Math.max(24,r.text.length));
 const span=target-1.1;
 const spare=span-rows.length*1.6;
 if(spare<0)throw Error('Fewer scenes or a longer edit will make this easier to read.');
 const total=weights.reduce((a,b)=>a+b,0);
 let end=0;
 return validate(rows.map((row,i)=>{
   const start=end;
   end=i===rows.length-1?span:Math.round(1000*(start+1.6+spare*weights[i]/total))/1000;
   if(row.text.length/(end-start)>20)throw Error('Shorten the text or choose a longer edit.');
   if(end-start>9)throw Error('Add another useful step or choose a shorter edit to avoid padding.');
   return {...row,start,end};
 }));
}
