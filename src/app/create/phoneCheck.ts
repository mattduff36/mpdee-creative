import {Input,BlobSource,ALL_FORMATS,AudioBufferSink,CanvasSink} from 'mediabunny';
import {formats,type Project} from './local';

const step=0.02;
async function levels(media:Input,start:number,span:number,signal:AbortSignal) {
 const audio=await media.getPrimaryAudioTrack();
 if(!audio)return null;
 const peaks=new Float32Array(Math.ceil(span/step));
 let samples=0;
 for await(const block of new AudioBufferSink(audio).buffers(start,start+span)){
  if(signal.aborted||block.buffer.numberOfChannels>2||block.buffer.sampleRate>96000||++samples>16384)
    throw Error('Cannot check the soundtrack safely.');
  for(let channel=0;channel<block.buffer.numberOfChannels;channel++){
   const data=block.buffer.getChannelData(channel);
   for(let i=0;i<data.length;i+=4){
    const index=Math.floor((block.timestamp-start+i/block.buffer.sampleRate)/step);
    if(index>=0&&index<peaks.length)peaks[index]=Math.max(peaks[index],Math.abs(data[i]));
   }
  }
 }
 if(!samples)throw Error('No audio samples could be checked.');
 return peaks;
}

// Detect new gaps, not intentional pauses. Never send media or persist measurements.
export async function checkPhoneMovie(original:Blob,result:Blob,project:Project,signal:AbortSignal){
 const open=(blob:Blob)=>new Input({source:new BlobSource(blob),formats:ALL_FORMATS});
 const src=open(original),out=open(result);
 const span=project.end-project.start;
 try{
  const v=await out.getPrimaryVideoTrack();
  const [w,h]=formats[project.ratio];
  if(!v||await v.getDisplayWidth()!==w||await v.getDisplayHeight()!==h||Math.abs(await out.computeDuration()-span)>.09)
    throw Error('Export size or timing did not match your edit. Your original is unchanged.');
  const pictures=new CanvasSink(v,{width:96});
  const targets=Array.from({length:Math.min(12,Math.max(3,Math.ceil(span)))},(_,i)=>i);
  const at=targets.map(i=>(i+.5)*span/targets.length);
  let seen=0;
  for await(const frame of pictures.canvasesAtTimestamps(at)){
    if(signal.aborted||!frame||Math.abs(frame.timestamp-at[seen])>.075)throw Error('Missing picture near '+at[seen].toFixed(2)+'s. No download.');
    seen++;
  }
  if(seen!==at.length) throw Error('Could not check the complete edit.');
  const before=await levels(src,project.start,span,signal);
  const after=await levels(out,0,span,signal);
  if(Boolean(before)!==Boolean(after))throw Error('Audio track changed unexpectedly. No download.');
  if(before&&after){
   let gap=0;
   for(let i=0;i<before.length;i++){
    gap=before[i]>.025&&after[i]<.003?gap+1:0;
    if(gap>=4)throw Error('Possible sound loss at '+((i-3)*step).toFixed(2)+'s. Your original is unchanged.');
   }
  }
  return seen;
 }finally{src.dispose();out.dispose()}
}
