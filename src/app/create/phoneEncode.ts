import {Input, BlobSource, ALL_FORMATS, Output, BufferTarget, Mp4OutputFormat, Conversion} from 'mediabunny';
import {draw,formats,type Project} from './local';

// Local evaluation only. Keep the media clock independent of real-time playback.
export async function phoneMovie(file:File,project:Project,rate:number,signal:AbortSignal,progress:(percent:number)=>void){
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 const target=new BufferTarget();
 const output=new Output({target,format:new Mp4OutputFormat()});
 const src=document.createElement('canvas'),frame=document.createElement('canvas');
 const [width,height]=formats[project.ratio];
 const ctx=src.getContext('2d');
 const start=performance.now();
 let count=0;
 try {
  if(!ctx||signal.aborted)throw Error('Cannot start local rendering.');
  const track=await input.getPrimaryVideoTrack();
  if(!track||!await track.canDecode())throw Error('This browser cannot decode your recording. Keep your original.');
  const sound=await input.getPrimaryAudioTrack();
  const job=await Conversion.init({input,output,tracks:'primary',tags:{},trim:{start:project.start,end:project.end},
    video:{codec:'avc',bitrate:rate,frameRate:30,processedWidth:width,processedHeight:height,
      allowTransformationMetadata:false,forceTranscode:true,
      process:async sample=>{
        if(signal.aborted||performance.now()-start>180000||++count>4000)throw Error('Stopped local rendering.');
        const k=Math.min(1,1920/Math.max(sample.displayWidth,sample.displayHeight));
        src.width=Math.round(sample.displayWidth*k);src.height=Math.round(sample.displayHeight*k);
        sample.draw(ctx,0,0,src.width,src.height);
        const image=await createImageBitmap(src);
        try { draw(frame,project,sample.timestamp,undefined,image); } finally {image.close()}
        return frame;
      }},
    audio:{codec:'aac',bitrate:128000,forceTranscode:true},showWarnings:false});
  if(!job.isValid||!job.utilizedTracks.includes(track)||(sound&&!job.utilizedTracks.includes(sound)))
    throw Error('Cannot preserve the recording in this browser. Keep your original and try Chrome on desktop.');
  job.onProgress=n=>progress(Math.round(100*n));
  const stop=()=>{void job.cancel()};
  if(signal.aborted)throw Error('Cancelled.');
  signal.addEventListener('abort',stop,{once:true});
  try {await job.execute()} finally {signal.removeEventListener('abort',stop)}
  if(signal.aborted||!count||!target.buffer||target.buffer.byteLength>32*1048576)throw Error('No video downloaded. Try a shorter clip.');
  return new Blob([target.buffer],{type:'video/mp4'});
 }finally{input.dispose();src.width=frame.width=0}
}
