import {Input,BlobSource,ALL_FORMATS} from 'mediabunny'
// Archive v1 stores media, not an assertion about its origin. Check actual tracks.
export async function eligible(file:File){
 if(typeof VideoEncoder==='undefined'||file.type!=='video/mp4'||file.size>32*1048576)return false
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS})
 try{
  const v=await input.getPrimaryVideoTrack()
  return !!v && (await input.getTracks()).length===1 && await v.getDisplayWidth()===720 &&
     await v.getDisplayHeight()===1280 && await v.computeDuration()<=9.001 && await v.canDecode()
 }catch{return false}finally{input.dispose()}
}
