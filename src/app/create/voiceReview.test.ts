import { test, expect } from '@jest/globals';
import {voiceReview,reviewTiming} from './voiceReview';
function audio(duration:number,until:number,sample=.12){
  const data=new Float32Array(8000*duration);
  for(let j=0;j<8000*until;j++)data[j]=j%2?sample:-sample;
  return {duration,numberOfChannels:2,sampleRate:8000,getChannelData:(n:number)=>n?data:new Float32Array(data.length)};
}
test('keeps a pause after the last sound on either channel',()=>{
  const s=voiceReview(audio(13,12.8));
  expect(s.finalSound).toBeCloseTo(12.8);
  expect(s.suggested).toBeCloseTo(13.6);
  expect(reviewTiming(s,12).cutsSpeech).toBe(true);
  expect(reviewTiming(s,s.suggested).cutsSpeech).toBe(false);
});
test('silence, clipping and excessive durations are distinct',()=>{
  expect(voiceReview(audio(5,0)).finalSound).toBe(0);
  expect(voiceReview(audio(1,1,1)).overload).toBe(true);
  expect(voiceReview(audio(60,60)).suggested).toBe(60);
  expect(()=>voiceReview(audio(61,0))).toThrow();
});
