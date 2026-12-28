import {expect,jest,test} from '@jest/globals';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {finish,review,storyboard,subtitles} from './timeline';
import {timingRepair} from './timingRepair';

const rows=storyboard('00:00:00,000 --> 00:00:00,500\nRotate the clay on the wheel.\n\n00:00:00,660 --> 00:00:02,660\nLift gently.');
const input={rows,voice:false,images:0};
test('one silent repair preserves original, caption content, scene metadata and downstream review',()=>{
  const original=[{...rows[0],photo:1,credit:'Workshop',heading:'Clay',accent:true},rows[1]];
  const before=JSON.stringify(original);
  const repair=timingRepair({...input,rows:original,images:1});
  if(repair.state!=='ready')throw Error('Missing repair');
  expect(repair.changed).toEqual([0,1]);
  expect(repair.next[0]).toEqual({...original[0],end:1.934});
  expect(repair.next[1].start).toBeCloseTo(2.094);
  expect(repair.duration).toBe(finish(repair.next));
  expect(review(repair.next,0,1,0)).toEqual({errors:[],warnings:[]});
  expect(storyboard(subtitles(repair.next)).map(r=>r.text)).toEqual(rows.map(r=>r.text));
  expect(timingRepair({...input,rows:repair.next,images:1}).state).toBe('clear');
  expect(JSON.stringify(original)).toBe(before);
});
test('absorbs the change in an existing gap and keeps a separate closing pause',()=>{
  const later={...rows[1],start:3,end:5};
  const repair=timingRepair({...input,rows:[rows[0],later]});
  if(repair.state!=='ready')throw Error('Missing proposal');
  expect(repair.next[1]).toBe(later);
  const pause=timingRepair({...input,rows:[{...later,start:56,end:60}]});
  if(pause.state!=='ready')throw Error('Missing pause');
  expect(pause.duration-pause.next[0].end).toBeCloseTo(1.1);
});
test('voice, missing images, visual guides, short clips and impossible or invalid edits stay held',()=>{
  for(const change of [
    {voice:true},{footage:3},{footage:NaN},{rows:[{...rows[0],line:[10,10,50,50]}]},
    {rows:[{...rows[0],photo:1}]},{rows:[{...rows[0],start:59,end:60}]},
    {rows:[{...rows[0],start:1}]},{rows:[{...rows[0],text:''}]},
  ])expect(timingRepair({...input,...change}).state).toBe('held');
  expect(timingRepair({...input,footage:6}).state).toBe('ready');
});

jest.mock('./paint',()=>({paint:jest.fn()}));
jest.mock('./play',()=>({playStory:jest.fn(async()=>new File(['fixture'],'fixture.mp4'))}));
jest.mock('../Planner',()=>()=>null);
jest.mock('../PostReview',()=>({PostReview:()=>null}));
jest.mock('./FirstFilm',()=>()=>null);
Object.assign(globalThis,{TextEncoder:require('util').TextEncoder});
const Story=require('./Story').default as typeof import('./Story').default;

test('editor preview and cancel keep export, applying resets rights and export, undo restores original scenes',async()=>{
  const host=document.createElement('div');
  const root=createRoot(host);
  const oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL;
  const env=globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT?:boolean};
  const oldAct=env.IS_REACT_ACT_ENVIRONMENT;
  env.IS_REACT_ACT_ENVIRONMENT=true;
  URL.createObjectURL=()=> 'blob:local';
  URL.revokeObjectURL=jest.fn<typeof URL.revokeObjectURL>();
  const button=(label:string)=>{
    const target=[...host.querySelectorAll('button')].find(b=>b.textContent===label);
    if(!target)throw Error('Missing '+label);
    return target;
  };
  const click=(label:string)=>act(()=>button(label).click());
  try{
    act(()=>root.render(<Story/>));
    const style=host.querySelector('select')!;
    act(()=>{style.value='text';style.dispatchEvent(new Event('change',{bubbles:true}))});
    const end=host.querySelectorAll<HTMLInputElement>('input[type=number]')[1];
    act(()=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(end,'0.62');
      end.dispatchEvent(new Event('input',{bubbles:true}));
    });
    const rights=host.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    act(()=>rights.click());
    await act(async()=>{button('Export story').click()});
    expect(host.querySelector('video')).toBeTruthy();
    click('Preview timing repair');
    click('Keep original timing');
    expect(host.querySelector('video')).toBeTruthy();
    click('Preview timing repair');
    click('Apply timing repair');
    expect(host.querySelector('video')).toBeNull();
    expect(host.querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(false);
    expect(button('Export story').disabled).toBe(true);
    expect(host.textContent).not.toContain('Apply timing repair');
    expect(Number(end.value)).toBeGreaterThan(.62);
    click('Undo scene edit');
    expect(Number(end.value)).toBeCloseTo(.62);
    expect(button('Preview timing repair')).toBeTruthy();
    expect(host.querySelector('video')).toBeNull();
  }finally{
    act(()=>root.unmount());
    URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke;env.IS_REACT_ACT_ENVIRONMENT=oldAct;
  }
});
