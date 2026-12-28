import {test,expect} from '@jest/globals';
import {propose} from './revise';
import {storyboard,validate} from './timeline';
const base=storyboard('One\nTwo\nThree\nFour');
test('opening treatment preserves words, timing and unchanged scene references',()=>{
 const result=propose(base,'Make the opening more dramatic');
 expect(result.after).toEqual({...base[0],accent:true});
 expect(result.next[1]).toBe(base[1]);
 expect(base[0].accent).toBeUndefined();
 expect(()=>propose(result.next,'Make the opening more dramatic')).toThrow();
});
test('explicit rewrite and bounded trims',()=>{
 expect(propose(base,'Change scene 2 to Match the edges.').after.text).toBe('Match the edges.');
 expect(propose(base,'Change the ending to Done').index).toBe(3);
 expect(propose(base,'Shorten the ending by 1 second').after.end).toBeCloseTo(base[3].end-1);
});
test('unsupported, unreadable or malformed edits are held',()=>{
 for(const ask of ['Post this edit','Change scene 7 to Another','Shorten ending by 5 seconds','Change opening to '+'x'.repeat(95)])expect(()=>propose(base,ask)).toThrow();
 expect(()=>validate([{...base[0],accent:1 as unknown as boolean}])).toThrow();
});
