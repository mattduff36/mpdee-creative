import {finish,review,type Beat} from './timeline';

type TimingInput={rows:Beat[];voice:boolean;images:number;footage?:number};
type Proposal=
  | {state:'clear'}
  | {state:'held';reason:string}
  | {state:'ready';next:Beat[];changed:number[];duration:number};

const hold=(reason:string):Proposal=>({state:'held',reason});

// Silent edits only. Spend spare gaps first, preserving up to the normal
// 160 ms between captions. Never compress the whole film to fit a limit.
export function timingRepair({rows,voice,images,footage}:TimingInput):Proposal{
  try{
    const before=review(rows,0,images,0);
    if(!before.warnings.length)return {state:'clear'};
    if(voice)return hold('Keep your narration in sync. Adjust the words or use captions timed to the recording.');
    if(before.errors.length)return hold(before.errors[0]);

    const changed:number[]=[];
    const next:Beat[]=[];
    for(const [i,row] of rows.entries()){
      const span=row.end-row.start;
      const dense=row.text.length/span>20;
      const gap=i?Math.min(.16,row.start-rows[i-1].end):0;
      const earliest=i?next[i-1].end+gap:0;
      const start=earliest>row.start+1e-8?Math.ceil(earliest*1000-1e-6)/1000:row.start;
      const minimum=Math.max(1,row.text.length/15);
      let end=dense||start!==row.start?
        Math.ceil((start+(dense?minimum:span))*1000-1e-6)/1000:row.end;
      if(i===rows.length-1&&end>59.6){
        if(58.9-start<minimum)return hold('There is too little room for a closing pause. Shorten the text or start the last scene earlier.');
        end=58.9;
      }
      if(end>60)return hold('Shorten the script to keep the story within one minute.');
      if(start!==row.start||end!==row.end){
        if(row.line)return hold('This change would move a visual guide. Check its position against the footage and adjust the scene manually.');
        changed.push(i);
        next.push({...row,start,end});
      }else next.push(row);
    }
    const duration=finish(next);
    if(footage!==undefined&&(!Number.isFinite(footage)||duration>footage))
      return hold('The longer timing needs more footage. Shorten the text or choose a longer clip.');
    const after=review(next,0,images,0);
    if(!changed.length||after.errors.length||after.warnings.length)
      return hold('Check the timing manually. The suggested change still needs work.');
    return {state:'ready',next,changed,duration};
  }catch{
    return hold('Correct the scene settings before changing the timing.');
  }
}
