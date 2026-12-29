import {inspectFile} from './local';

// A reference is never attached to a draft. Keep only a coarse, editable timing suggestion.
export async function pace(file:File,abort:AbortSignal){
 if(file.type!=='video/mp4'||file.size>16*1024*1024)throw Error('Choose an MP4 no larger than 16 MiB.');
 await inspectFile(file);
 abort.throwIfAborted();
 const media=document.createElement('video'), canvas=document.createElement('canvas');
 canvas.width=24;canvas.height=16;
 const g=canvas.getContext('2d',{willReadFrequently:true});
 if(!g)throw Error('No local canvas');
 media.muted=true;media.playsInline=true;media.preload='auto';
 const url=URL.createObjectURL(file);
 const deadline=performance.now()+15000;
 function until(event:'loadeddata'|'seeked',start:()=>void){
  return new Promise<void>((resolve,reject)=>{
   const clean=()=>{clearTimeout(timer);media.removeEventListener(event,pass);media.removeEventListener('error',fail);abort.removeEventListener('abort',fail)};
   function fail(){clean();reject(Error('Reference unavailable'))}
   function pass(){clean();resolve()}
   const timer=setTimeout(fail,Math.max(0,Math.min(4000,deadline-performance.now())));
   if(abort.aborted||performance.now()>=deadline)return fail();
   media.addEventListener(event,pass);media.addEventListener('error',fail);abort.addEventListener('abort',fail);
   try{start()}catch{fail()}
  });
 }
 try{
  await until('loadeddata',()=>{media.src=url});
  const seconds=media.duration;
  if(!Number.isFinite(seconds)||seconds<3||seconds>60||!media.videoWidth||!media.videoHeight||Math.max(media.videoWidth,media.videoHeight)>1920||media.videoWidth*media.videoHeight>2073600)throw Error('Duration or size');
  const frames=Math.ceil(seconds*2);
  let previous:Uint8ClampedArray|undefined, last=-2,changes=0;
  for(let i=0;i<frames;i++){
   abort.throwIfAborted();
   if(i)await until('seeked',()=>{media.currentTime=i/2});
   g.drawImage(media,0,0,24,16);
   const data=g.getImageData(0,0,24,16).data;
   if(previous){
    let delta=0;
    for(let k=0;k<data.length;k+=4)
     delta+=Math.abs(data[k]-previous[k])+Math.abs(data[k+1]-previous[k+1])+Math.abs(data[k+2]-previous[k+2]);
    if(delta/(24*16*3)>36 && i-last>=2){last=i;changes++}
   }
   previous=data;
  }
  const average=seconds/(1+changes);
  return {changes,seconds:Math.round(seconds),suggested:changes<2?null:average<4.5?12:average<5.5?15:18};
 } finally {media.removeAttribute('src');media.load();URL.revokeObjectURL(url);canvas.width=0}
}
