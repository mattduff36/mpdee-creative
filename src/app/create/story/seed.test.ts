/** @jest-environment node */
import {test,expect} from '@jest/globals';
import {retime,seed} from './seed';
import {finish} from './timeline';
const brief={title:'Fly a kite',network:'TikTok',at:100,words:['Fold a square','Mark the crease','Check both sides']};
test('seed transfers only text, destination and title',()=>{
 const result=seed(JSON.stringify({...brief,approved:true}),101);
 expect(Object.keys(result)).toEqual(['rows','title','network']);
 expect(result.rows.map(r=>r.text)).toEqual(brief.words);
 for(const value of [{network:'API'},{words:['a']},{at:9999},{at:-400000}])
   expect(()=>seed(JSON.stringify({...brief,...value}),101)).toThrow();
});
test('longer timing requires substance, avoids padding and leaves room for the ending',()=>{
 const input='One\nA substantially longer second line\nThree\nFour';
 const x=retime(input,24);
 expect(finish(x)).toBe(24);
 expect(x[1].end-x[1].start).toBeGreaterThan(x[0].end);
 for(const t of [24,36,60])expect(finish(retime(Array(8).fill('An example').join('\n'),t))).toBe(t);
 for(const bad of [input+' -->','One\nTwo\nThree',Array(5).fill('x'.repeat(110)).join('\n')])
   expect(()=>retime(bad,24)).toThrow();
 expect(()=>retime(input,60)).toThrow();
});
