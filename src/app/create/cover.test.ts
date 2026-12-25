import {expect, jest, test} from '@jest/globals';
Object.assign(globalThis, {TextEncoder: require('node:util').TextEncoder});
const {coverFrame, coverTimes} = require('./cover') as typeof import('./cover');
import type {Project} from './local';
import {cuts} from './direction';

const fixture = {
  ratio:'Vertical', start:0, end:12, style:'Explainer', source:false, idea:'Canal history',
  words:['Start', 'The middle scene is deliberately longer than the other two.', 'End'],
} as Project;
const file = new File(['test'], 'clip.mp4',{type:'video/mp4'});
test('candidate covers stay inside each edited scene',()=>{
  for(const p of [fixture,{...fixture,source:true},{...fixture,start:7,end:8}]) {
    const bounds=cuts(p);
    coverTimes(p).forEach((t,i)=>{
      expect(t).toBeGreaterThan(bounds[i]);
      expect(t).toBeLessThan(bounds[i+1]);
    });
  }
});
test('invalid selection or cancelled operation never opens a decoder',async()=>{
  const ac = new AbortController();
  for(const n of [-1,3,1.5,NaN])
    await expect(coverFrame(file,fixture,n,ac.signal)).rejects.toThrow('Cover unavailable');
  ac.abort();
  await expect(coverFrame(file,fixture,0,ac.signal)).rejects.toThrow('Cover unavailable');
});
test('release the object URL on cancellation during decode',async()=>{
  const ac = new AbortController();
  const load = jest.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{});
  const release = jest.fn<typeof URL.revokeObjectURL>();
  const original=[URL.createObjectURL,URL.revokeObjectURL] as const;
  try {
    URL.createObjectURL = ()=>'blob:test';
    URL.revokeObjectURL = release;
    const pending=coverFrame(file,fixture,1,ac.signal);
    ac.abort();
    await expect(pending).rejects.toThrow('decoded');
    expect(release).toHaveBeenCalledWith('blob:test');
    expect(load).toHaveBeenCalledTimes(1);
  } finally {
    load.mockRestore();
    [URL.createObjectURL,URL.revokeObjectURL]=original;
  }
});
