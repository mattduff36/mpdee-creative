export type Beat={start:number;end:number;text:string;heading:string;photo:number;credit:string;line?:number[];accent?:boolean};
export const themes=['Field notes','Road test','At the table'] as const;
export type Theme=typeof themes[number];
export const safeText=(s:string)=>s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ').replace(/\s+/g,' ').trim();
const stamp=(t:number)=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',');
export function subtitles(rows:Beat[]){
  return rows.map((r,i)=>[i+1,stamp(r.start)+' --> '+stamp(r.end),safeText(r.text)].join('\n')).join('\n\n')+'\n';
}
export function validate(rows:Beat[]){
  if(rows.length<1||rows.length>24)throw Error('Use 1–24 captions.');
  rows.forEach((r,i)=>{
    if(!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.start<(rows[i-1]?.end??0)||
      r.end-r.start<.29999||r.end>60) throw Error('Check timing on line '+(i+1)+'. Use at least 0.3 seconds without overlap, within one minute.');
    if(r.accent!==undefined&&typeof r.accent!=="boolean")throw Error("Invalid scene emphasis.");
    if(r.line&&(r.line.length!==4||r.line.some(x=>!Number.isFinite(x)||x<0||x>100)))throw Error('Use guide positions from 0 to 100.');
    if(!safeText(r.text)||r.text.length>110||r.heading.length>44||r.credit.length>60||
      !Number.isInteger(r.photo)||r.photo<0||r.photo>6)throw Error('Check the text and picture on line '+(i+1)+'. Use 1–110 characters.');
  });
  return rows;
}
function seconds(s:string){
  const m=/^00:([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(s);
  if(!m)throw Error('Use SRT times such as 00:00:02,500.');
  return +m[1]*60 + +m[2] + +m[3]/1000;
}
export function storyboard(input:string){
  if(!input.trim()||input.length>16000)throw Error('Enter a short script or choose a UTF-8 SRT file up to 16 KB.');
  const s=input.replace(/^\uFEFF/,'').trim().replace(/\r\n?/g,'\n');
  const timed=s.includes('-->');
  let t=.12;
  return validate(s.split(timed?/\n[ \t]*\n+/:/\n+/).map((block,i)=>{
    const lines=block.trim().split('\n');
    if(timed&&/^\d+$/.test(lines[0]))lines.shift();
    const marks=timed?lines.shift()?.split(/\s+-->\s+/):null;
    if(timed&&marks?.length!==2)throw Error('Check the SRT timestamps on line '+(i+1)+'.');
    const text=safeText(lines.join(' '));
    const start=marks?seconds(marks[0]):t;
    const end=marks?seconds(marks[1]):Math.round((start+Math.max(2.4,text.length/15))*1000)/1000;
    t=Math.round((end+.16)*1000)/1000;
    return {start,end,text,heading:'',photo:0,credit:''};
  }));
}
export function moment(rows:Beat[],t:number){
  let index=0;
  while(index+1<rows.length&&t>=rows[index+1].start)index++;
  const beat=rows[index];
  return {index,beat,visible:t>=beat.start&&t<beat.end};
}
export function finish(rows:Beat[],voice=0){
  return Math.min(60,Math.max(voice,rows[rows.length-1].end+(voice >= rows[rows.length-1].end ? 0 : 1.1)));
}
export function coverIndices(rows:Beat[]){
  return [0,Math.floor(rows.length/2),rows.length-1];
}
export function review(rows:Beat[],voice:number,images:number,finalSound:number){
  validate(rows);
  const errors:string[]=[],warnings:string[]=[];
  rows.forEach((b,i)=>{
    if(b.photo>images)errors.push('Choose an available picture for line '+(i+1)+'.');
    if(b.text.length/(b.end-b.start)>20)warnings.push('Line '+(i+1)+' may be too fast to read.');
  });
  const last=rows[rows.length-1];
  if(voice&&finalSound>last.end+.45)warnings.push('The recording continues after your last caption.');
  if(voice&&last.start>finalSound+.4)warnings.push('The last caption begins after the detected audio. Check your ending.');
  if(finish(rows,voice)-(finalSound || last.end)<.4)warnings.push('Leave time after the last line.');
  return {errors,warnings};
}
