// Signal review only. No speech leaves the device and no word recognition is implied.
export function voiceReview(buffer: Pick<AudioBuffer,'sampleRate'|'numberOfChannels'|'duration'|'getChannelData'>) {
  const {sampleRate,numberOfChannels,duration}=buffer;
  if(!Number.isFinite(duration)||duration<=0||duration>60||numberOfChannels<1||numberOfChannels>2||
    sampleRate<8000||sampleRate>96000) throw Error('Choose up to 60 seconds of mono or stereo audio.');
  const step=Math.round(sampleRate*.02);
  const active:boolean[]=[];
  let clipped=0, total=0;
  for(let channel=0;channel<numberOfChannels;channel++){
    const data=buffer.getChannelData(channel);
    for(let start=0;start<data.length;start+=step){
      const end=Math.min(start+step,data.length);
      let sum=0;
      for(let j=start;j<end;j++){
        sum+=data[j]*data[j];
        if(Math.abs(data[j])>=.999)clipped++;
      }
      const k=start/step;
      active[k]=!!active[k]||sum/(end-start)>.0001;
      total+=end-start;
    }
  }
  const last=active.lastIndexOf(true);
  const finalSound=last<0?0:Math.min(duration,(last+1)*step/sampleRate);
  const suggested=Math.min(60,Math.max(1,Math.ceil(Math.max(duration,finalSound+.8)*100-1e-8)/100));
  return {duration,finalSound,suggested,overload:clipped>total*.001};
}

export function reviewTiming(summary:ReturnType<typeof voiceReview>,seconds:number) {
  const cutsSpeech=summary.finalSound>seconds+.02;
  const advice=!summary.finalSound?'Very little sound detected. Check the recording volume.'
    : cutsSpeech?'The video ends while audio is still playing.'
    : seconds-summary.finalSound<.45?'The ending is tight. Leave a moment after the last word.'
    : seconds-summary.finalSound>3?'There are over three quiet seconds at the end. Check the pacing.'
    :'The detected audio fits. Check that each scene matches the words.';
  return {cutsSpeech,advice};
}
