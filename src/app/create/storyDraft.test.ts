/** @jest-environment node */
import {expect,test} from '@jest/globals';
import {readDraft,encodeDraft,type StoryFile} from './story/draft';
import {storyboard} from './story/timeline';
import {fingerprint,manualLog} from './packRevision';
const story:StoryFile={title:'Practice',version:1,theme:'Field notes',requireClip:false,
  rows:storyboard('A question\nA useful answer'),credit:'Owner',copies:{Instagram:'Reel'}};
function file(data:unknown){return new File([JSON.stringify(data)],'draft.json')}
test('reopen edits and discard extra fields and rights',async()=>{
 const encoded=encodeDraft(story);
 expect(await readDraft(new File([encoded],'test.json'))).toEqual(story);
 expect(await readDraft(file({...story,rights:true,remote:'https://example.invalid'}))).toEqual(story);
});
test('reject broken, unsafe and oversized drafts',async()=>{
 for(const change of [{version:2},{theme:'invalid'},{rows:[]},{rows:[{...story.rows[0],line:[-1,100,1,1]}]},
  {copies:{TikTok:'a'.repeat(1801)}},{title:'x'.repeat(99000)},{rows:[story.rows[0],story.rows[0]]}])
   await expect(readDraft(file({...story,...change}))).rejects.toThrow();
});
test('stable video fingerprint and blank rows per selected channel and age',async()=>{
 const key=await fingerprint(new TextEncoder().encode('abc'));
 expect(key).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
 const rows=manualLog(key,['YouTube','Instagram']).trim().split('\r\n');
 expect(rows.length).toBe(7);
 expect(rows.every(r=>r.split(',').length===14)).toBe(true);
 expect(rows[3]).toContain(',72,,manual,,,,,,');
 expect(()=>manualLog('=1+1',['TikTok'])).toThrow();
})
