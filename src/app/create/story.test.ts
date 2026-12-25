import {expect,test} from '@jest/globals';
import {storyboard,subtitles,review,finish,moment,coverIndices} from './story/timeline';
const sample='1\r\n00:00:00,100 --> 00:00:01,000\r\nAn opening.\r\n\r\n2\r\n00:00:01,200 --> 00:00:03,340\r\nA second\r\nline.';
test('multiline and fractional SRT timings survive a round trip',()=>{
 const r=storyboard(sample);
 expect(r[1].text).toBe('A second line.');
 expect(storyboard(subtitles(r))).toEqual(r);
 expect(moment(r,.95).visible).toBe(true);
 expect(moment(r,1.1).visible).toBe(false);
 expect(moment(r,1.2).index).toBe(1);
 expect(moment(r,3.34).visible).toBe(false);
 expect(finish(r,5)).toBe(5);
 expect(finish(r)).toBeCloseTo(4.44);
});
test('reject bad timing, overlaps, incomplete captions and oversized input',()=>{
 for(const bad of ['',sample.replace('01,200','00,850'),sample.replace('03,340','61,000'),sample.replace('01,200','03,200'),sample.replace('03,340','03,abc'),'x'.repeat(111),Array(25).fill('word').join('\n'),'1\n00:00:02,000 --> 00:00:04,000']) expect(()=>storyboard(bad)).toThrow();
});
test('unavailable pictures are blocked and speech drift flagged',()=>{
 const r=storyboard(sample);
 r[0].photo=3;
 expect(review(r,6,1,5.8).errors).toHaveLength(1);
 expect(review(r,6,3,5.8).warnings).toEqual(['The recording continues after your last caption.', 'Leave time after the last line.']);
 expect(review(r,3,3,.3).warnings).toHaveLength(1);
 expect(coverIndices(storyboard('One\nTwo\nThree\nFour\nFive'))).toEqual([0,2,4]);
});
test('untrusted strings stay plain text',()=>{
 const r=storyboard('Example\n<script>fake()</script>\nFinish');
 expect(r[1].text).toBe('<script>fake()</script>');
 expect(r[2].start).toBeGreaterThan(r[1].end);
});
