import {beforeEach,afterEach,expect,test,jest} from '@jest/globals';
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {TextEncoder as Encoder} from 'util';
import TeamFilm,{type FilmStatus} from './TeamFilm';
import type {Take} from './device';
let root:Root, node:HTMLDivElement;
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true,TextEncoder:Encoder});node=document.createElement('div');document.body.appendChild(node);root=createRoot(node)});
afterEach(()=>{act(()=>root.unmount());node.remove()});
function click(name:string){
 const b=Array.from(node.querySelectorAll('button')).find(x=>x.textContent?.trim()===name);
 if(!b)throw Error(name);
 act(()=>b.click())
}
const film:FilmStatus={state:'eligible',subject:null,idea:null,credits:null,digest:null,bytes:null,reads:0};
test('Only consent for the revised request permits a replacement',()=>{
 const run=jest.fn();
 act(()=>root.render(<TeamFilm actor="a" film={{...film,replacement:true}} act={run}/>));
 act(()=>node.querySelector('input')!.click());click('Create your own video');
 expect(node.textContent).toContain('clears your consent');
 expect(node.querySelector('input')!.checked).toBe(false);
 click('Request my AI film');expect(run).not.toHaveBeenCalled();
 click('Try an example');act(()=>node.querySelector('input')!.click());click('Request my AI film');
 expect(run).toHaveBeenCalledTimes(1)
});
test('Removal needs separate confirmation, can be cancelled and cannot double submit',()=>{
 const run=jest.fn();
 act(()=>root.render(<TeamFilm actor="a" film={{...film,state:'queued'}} act={run}/>));
 click('Remove request and film');click('Keep my request');expect(run).not.toHaveBeenCalled();
 click('Remove request and film');click('Permanently remove');
 expect(run).toHaveBeenCalledWith('withdrawFilm');expect(run).toHaveBeenCalledTimes(1);
 expect(node.textContent).not.toContain('Permanently remove');
});
test('Combined media, not trimmed length, sets the backup limit',async()=>{
 const {backupFits}=await import('./device');
 const Library=(await import('./Library')).default;
 const sized=(n:number)=>({size:n,type:'video/mp4'} as File);
 const take={draft:{id:'cloud:test'},assets:{video:sized(20*1048576)}} as Take;
 expect(backupFits(take)).toBe(false);
 expect(backupFits({...take,assets:{video:sized(16*1048576-1)}})).toBe(false);
 expect(backupFits({...take,assets:{video:sized(15*1048576),voice:sized(1048576)}})).toBe(false);
 expect(backupFits({...take,assets:{video:sized(1048576)}})).toBe(true);
 act(()=>root.render(<Library take={take} actor="a" restore={async()=>{}} working={()=>{}} disabled={false} rights/>));
 const disabled=Array.from(node.querySelectorAll('button:disabled')).map(b=>b.textContent);
 expect(disabled).toEqual(['Save encrypted device copy','Download editable archive']);
 expect(node.textContent).toContain('Trimming does not shrink');
});
