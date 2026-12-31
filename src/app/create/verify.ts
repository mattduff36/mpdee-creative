import { Input,BlobSource,ALL_FORMATS,CanvasSink } from 'mediabunny'
// This family has no separate caption band. Compare the full frame.
export function sampler(){
 const small=document.createElement('canvas');small.width=90;small.height=160
 const ctx=small.getContext('2d',{willReadFrequently:true})!
 ctx.imageSmoothingQuality='high'
 return (image:CanvasImageSource)=>{
  ctx.drawImage(image,0,0,90,160)
  return ctx.getImageData(0,0,90,160).data
 }
}
export async function verify(movie:Blob,expected:Uint8ClampedArray[],active:()=>boolean){
 const fail=(i:number)=>Error('Output check failed at '+(i/30).toFixed(2)+' s. Download withheld.')
 if(!active()||movie.size>32*1048576||!movie.size||expected.length<120||expected.length>270)throw fail(0)
 const input=new Input({source:new BlobSource(movie),formats:ALL_FORMATS})
 try{
  const tracks=await input.getTracks(),track=await input.getPrimaryVideoTrack()
  if(tracks.length!==1||!track||await track.getDisplayWidth()!==720||await track.getDisplayHeight()!==1280||
    Math.abs(await track.computeDuration()-expected.length/30)>.008) throw fail(0)
  const pixels=sampler()
  let n=0
  for await(const frame of new CanvasSink(track,{width:720,height:1280,fit:"contain",poolSize:2}).canvases()){
   if(!active()||n>=expected.length||!(Math.abs(frame.timestamp-n/30)<.005))throw fail(n)
   const a=expected[n],b=pixels(frame.canvas)
   if(!a||a.length!==b.length)throw fail(n)
   let total=0,large=0
   for(let j=0;j<b.length;j+=4){
    const d=Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2])
    total+=d
    if(d>125)large++
   }
   if(total>90*160*30||large>90*160*.015)throw fail(n)
   n++
  }
  if(!active()||n!==expected.length)throw fail(n)
 }finally{input.dispose()}
}
