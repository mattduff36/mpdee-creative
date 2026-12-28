import { themes, validate, type Beat, type Theme } from './timeline';
import { destinations, type Network } from '../local';

export type StoryFile = {
  version: 1; title: string; theme: Theme; requireClip: boolean;
  rows: Beat[]; credit: string; copies: Partial<Record<Network,string>>;
};
export const draftLimit = 96 * 1024;
function fail():never {throw Error('Choose a valid Studio story draft. The current story has not changed.')}
function text(v: unknown, max: number) {
  if(typeof v !== 'string'||v.length>max||/[\u0000\u202a-\u202e\u2066-\u2069]/.test(v))fail();
  return v;
}
function parse(v: unknown):StoryFile {
  if(!v||typeof v!=='object')fail();
  const x=v as StoryFile;
  if(x.version!==1||!themes.includes(x.theme)||typeof x.requireClip!=='boolean'||
    !Array.isArray(x.rows)||x.rows.length>24||!x.copies||typeof x.copies!=='object'||Array.isArray(x.copies))fail();
  const rows=validate(x.rows.map(r=>{
    if(!r||typeof r!=='object'||(r.line!==undefined&&!Array.isArray(r.line)))fail();
    return {start:r.start,end:r.end,text:text(r.text,110),heading:text(r.heading,44),
      credit:text(r.credit,60),photo:r.photo,line:r.line,accent:r.accent};
  }));
  const copies:StoryFile['copies']={};
  for(const n of destinations)if(Object.prototype.hasOwnProperty.call(x.copies,n))copies[n]=text(x.copies[n],1800);
  return {version:1,title:text(x.title,44),theme:x.theme,requireClip:x.requireClip,
    rows,credit:text(x.credit,600),copies};
}
export function encodeDraft(d:StoryFile){
  const data=new Blob([JSON.stringify(parse(d))],{type:'application/json'});
  if(data.size>draftLimit)fail();
  return data;
}
export async function readDraft(file:File){
  if(!file.size||file.size>draftLimit||!file.name.toLowerCase().endsWith('.json'))fail();
  try{return parse(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())))}
  catch{return fail()}
}
