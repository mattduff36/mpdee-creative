import {test,expect} from '@jest/globals';
import {blank,nextCheck} from './nextCheck';
test('missing resources are unknown and zero is explicit',()=>{
 expect(nextCheck(blank,0,'views',24,null)).toContain('unknown cost');
 expect(nextCheck({cost:'0',edits:'0',minutes:'0'},0,'views',24,null)).toContain('£0.00 · 0 min · 0 revisions. Check distribution');
});
test('no claims from sparse comparisons or invalid costs',()=>{
 expect(nextCheck({...blank,edits:'3'},7,'views',48,null)).toContain('Build a comparable baseline');
 expect(nextCheck({...blank,cost:'-3'},7,'views',48,null)).toMatch(/^Enter/);
 expect(nextCheck({cost:'1.25',minutes:'15',edits:'2'},99,'views',72,1.7)).toContain('Review the brief');
});
