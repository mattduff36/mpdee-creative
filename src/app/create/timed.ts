import {Input,BlobSource,ALL_FORMATS,canEncodeAudio} from 'mediabunny'
// Archive v1 stores media, not an assertion about its origin. Check actual tracks.
export async function eligible(file:File){
 if(typeof VideoEncoder==='undefined'||file.type!=='video/mp4'||file.size>32*1048576)return false
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS})
 try{
  const v=await input.getPrimaryVideoTrack()
  const tracks=await input.getTracks()
  if(tracks.length!==1){
    const a=await input.getPrimaryAudioTrack()
    if(tracks.length!==2||!a||typeof AudioEncoder==='undefined'||!await a.canDecode())return false
    const numberOfChannels=await a.getNumberOfChannels(), sampleRate=await a.getSampleRate()
    if(![1,2].includes(numberOfChannels)||![44100,48000].includes(sampleRate)||
       !await canEncodeAudio('aac',{numberOfChannels,sampleRate,bitrate:128000}))return false
  }
  return !!v && await v.getDisplayWidth()===720 &&
     await v.getDisplayHeight()===1280 && await v.computeDuration()<=9.001 && await v.canDecode()
 }catch{return false}finally{input.dispose()}
}
