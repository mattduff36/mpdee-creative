import {verify,sampler} from './verify'
import {picture} from './device'
import {inspectFile} from './local'
import {Input,BlobSource,ALL_FORMATS,Output,BufferTarget,Mp4OutputFormat,CanvasSource,CanvasSink} from 'mediabunny'
import {orderFile,reopen} from './reopen'
export function mount(root:ShadowRoot,accept:(file:File)=>Promise<void>){
 root.innerHTML="<style>\n*{box-sizing:border-box}:host{display:block;background:#f5f5ef;color:#153732;font:17px/1.45 system-ui,Arial,sans-serif;margin:0}.body{margin:3vh auto;max-width:680px;padding:0 18px}small{font-weight:700;letter-spacing:.09em;color:#136955}h1{line-height:1.1;font-size:clamp(1.8rem,6vw,2.65rem);margin:12px 0}button,a,input::file-selector-button{display:inline-block;background:#155a50;color:white;padding:12px 15px;border:0;border-radius:9px;font:inherit;cursor:pointer}button:disabled{opacity:.6;cursor:auto}input{max-width:100%;font:inherit}input[type=checkbox]{width:21px;height:21px;vertical-align:middle}section{display:flex;gap:12px;align-items:center;background:white;border-radius:12px;margin:12px 0;padding:10px}section button,#clear{background:#dfede9;color:#103730}canvas{width:22%;max-width:70px}p{margin:12px 0}label{display:block;margin:16px 0}video{display:block;width:min(100%,320px);margin:12px auto}a{margin-bottom:20px}*:focus-visible{outline:3px solid #1751da;outline-offset:3px}[hidden]{display:none}#status{font-weight:600}</style>\n<div class=\"body\"><small>MPDEE STUDIO \u00b7 TWO SHOTS</small><h1>Combine a photo and video</h1>\n<p>Choose one photo and one video. Show the photo for 3 seconds and use up to the first 6 seconds of your clip, without sound.</p>\n<p>Files stay in this tab. Keep your originals. Refresh clears the edit.</p>\n<label>Photo \u00b7 JPEG or PNG up to 6 MiB<br><input type=file id=photo accept=\"image/jpeg,image/png\"></label>\n<label>Video \u00b7 MP4, MOV or WebM<br>1\u201360 seconds, up to 160 MiB<br><input type=file id=clip accept=\"video/mp4,video/quicktime,video/webm,.mov\"></label>\n<details><summary>Keep or reopen the shot order</summary>\n<p>Choose both originals first. The unencrypted order file contains their fingerprints and order only. Keep it private. You will need the same files and fresh permission.</p>\n<button id=keep disabled>Download order</button>\n<label>Reopen order <input type=file id=restore accept=\".json\" disabled></label></details><div id=shots></div><button id=swap disabled>Reverse order</button> <button id=clear>Clear</button>\n<label><input type=checkbox id=rights disabled> I have permission to use both files in this video.</label>\n<button id=save disabled>Make silent MP4</button><p role=status id=status>Choose both files to preview the order.</p>\n<video id=result controls playsinline hidden></video><button disabled id=\"send\">Use this cut in the editor</button><p>Continue with one silent clip. Keep your originals and order file separately to change the two shots later.</p><a hidden id=download download=\"studio-two-shots.mp4\">Download MP4</a><p><a href=\"/licenses/mediabunny.txt\" target=\"_blank\" rel=\"noopener noreferrer\">MediaBunny source and licence</a></p></div>"
const el=<T extends HTMLElement>(id:string)=>root.getElementById(id) as T
const photo=el<HTMLInputElement>('photo'), clip=el<HTMLInputElement>('clip'), rights=el<HTMLInputElement>('rights')
const swap=el<HTMLButtonElement>('swap'),save=el<HTMLButtonElement>('save'),result=el<HTMLVideoElement>('result'),download=el<HTMLAnchorElement>('download')
const keep=el<HTMLButtonElement>('keep'),restore=el<HTMLInputElement>('restore')
let version=0,release=()=>{},reverse=false
const say=(text:string)=>el('status').textContent=text
const send=el<HTMLButtonElement>('send')
function discard(){
 send.disabled=true;send.onclick=null
 result.pause();result.removeAttribute('src');result.load();result.hidden=true
 if(download.hasAttribute('href'))URL.revokeObjectURL(download.href)
 download.removeAttribute('href');download.hidden=true
}
function clear(){
 version++;keep.disabled=restore.disabled=true;restore.value='';release();release=()=>{};discard();rights.checked=false
 rights.disabled=swap.disabled=save.disabled=true;el('shots').replaceChildren()
}
function canvas(){
 const c=document.createElement('canvas');c.width=720;c.height=1280;return c
}
function paint(c:HTMLCanvasElement,s:ImageBitmap|HTMLCanvasElement|OffscreenCanvas){
 const g=c.getContext('2d')!, k=Math.min(720/s.width,1280/s.height)
 g.fillStyle='#0a181b';g.fillRect(0,0,720,1280)
 g.drawImage(s,(720-s.width*k)/2,(1280-s.height*k)/2,s.width*k,s.height*k)
}
function check(x:unknown,message:string):asserts x{if(!x)throw Error(message)}
async function load(restored:unknown=false){
 clear()
 const v=version, a=photo.files?.[0],b=clip.files?.[0]
 if(!a||!b){say('Choose both files to preview the order.');return}
 say('Checking both files on this device…')
 let img:ImageBitmap|undefined,input:Input|undefined
 const cleanup=()=>{img?.close();input?.dispose()}
 try{
  check(/\.(jpe?g|png)$/i.test(a.name)&&(/\.png$/i.test(a.name)===(a.type==='image/png')),'Choose a matching JPEG or PNG file.')
  await inspectFile(b,true)
  const still=img=await picture(a)
  check(Math.max(still.width,still.height)<=4096,'Choose a smaller image.')
  input=new Input({source:new BlobSource(b),formats:ALL_FORMATS})
  const track=await input.getPrimaryVideoTrack()
  check(track&&await track.canDecode(),'This browser cannot decode the video. Try opening the same original in desktop Chrome.')
  const w=await track.getDisplayWidth(),h=await track.getDisplayHeight()
  check(w>0&&h>0&&w*h<=8294400&&Math.max(w,h)<=4096,'Use a clip up to 4K.')
  const seconds=await track.computeDuration()
  check(seconds>=1&&seconds<=60,'Choose a clip between 1 and 60 seconds.')
  const frames=Math.floor(Math.min(6,seconds)*30)
  const sink=new CanvasSink(track,{width:720,height:1280,fit:'contain',poolSize:2})
  const first=await sink.getCanvas(0)
  check(first,'Cannot read the opening frame.')
  if(v!==version){cleanup();return}
  release=cleanup
  const order=reverse?['Video','Photo']:['Photo','Video']
  order.forEach((name,i)=>{
    const card=document.createElement('section'),c=canvas()
    paint(c,name==='Photo'?still:first.canvas)
    c.setAttribute('aria-label',name+' preview')
    card.append(c,document.createTextNode((i+1)+'. '+name+' · '+(name==='Photo'?3:(frames/30).toFixed(2))+' s'))
    el('shots').append(card)
  })
  swap.disabled=keep.disabled=restore.disabled=false
  keep.onclick=async()=>{
   if(v!==version||keep.disabled)return
   keep.disabled=true
   try{
    const text=await orderFile(a,b,reverse)
    if(v!==version)return
    const link=document.createElement('a')
    const url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
    link.download='studio-order.json';link.href=url;link.click()
    setTimeout(()=>URL.revokeObjectURL(url),20000)
    say('Order download requested. Keep both originals with the file.')
   }catch{if(v===version)say('Order unavailable. Keep this tab open.')}
   finally{if(v===version)keep.disabled=false}
  }
  const applyOrder=async()=>{
   const file=restore.files?.[0]
   if(!file||photo.files?.[0]!==a||clip.files?.[0]!==b)return
   clear()
   const id=version
   say('Comparing the originals…')
   try{
    const order=await reopen(file,a,b)
    if(version===id){reverse=order;await load(true)}
   }catch(err){
    if(version===id){
     restore.disabled=false
     restore.onchange=applyOrder
     say(err instanceof Error?err.message:'Cannot reopen this order.')
    }
   }
  }
  restore.onchange=applyOrder
  const ok=typeof VideoEncoder!=='undefined'&&(await VideoEncoder.isConfigSupported({codec:'avc1.42001f',width:720,height:1280,framerate:30,bitrate:3000000})).supported
  if(v!==version)return
  if(!ok){say('Preview only. This browser cannot encode this MP4. Try desktop Chrome.');return}
  rights.disabled=false
  say((restored===true?'Order restored. ':'')+'Check the order and confirm permission to continue.')
  rights.onchange=()=>{if(v===version){save.disabled=!rights.checked;discard()}}
  save.onclick=async()=>{
    if(!rights.checked||v!==version||save.disabled)return
    save.disabled=rights.disabled=true;discard()
    const c=canvas(),target=new BufferTarget(),out=new Output({format:new Mp4OutputFormat(),target})
    try{
     const video=new CanvasSource(c,{codec:'avc',bitrate:3000000})
     out.addVideoTrack(video,{frameRate:30});await out.start()
     const framesSeen:Uint8ClampedArray[]=[],capture=sampler()
     let i=0
     const append=async()=>{
       check(v===version&&rights.checked,'Edit changed.')
       if(i%30===0)say('Making MP4 · '+i+' of '+(frames+90)+' frames')
       framesSeen.push(capture(c))
       await video.add(i++/30,1/30)
     }
     for(const name of order){
       if(name==='Photo'){paint(c,still);for(let j=0;j<90;j++)await append()}
       else{
         let n=0
         for await(const item of sink.canvasesAtTimestamps(Array.from({length:frames},(_,j)=>j/30))){
           check(item&&Math.abs(item.timestamp-n++/30)<.12,'Missing video frame.')
           paint(c,item.canvas);await append()
         }
         check(n===frames,'Video incomplete.')
       }
     }
     video.close();await out.finalize()
     check(target.buffer&&target.buffer.byteLength>0&&v===version,'Edit changed.')
     const movie=new Blob([target.buffer],{type:'video/mp4'})
     say('Checking picture order and timing...')
     await verify(movie,framesSeen,()=>v===version&&rights.checked)
     check(v===version&&rights.checked,'Edit changed.')
     const url=URL.createObjectURL(movie)
     result.src=download.href=url;result.hidden=download.hidden=false
     send.disabled=false
     send.onclick=()=>{
       if(v!==version||!rights.checked||send.disabled||result.hidden)return
       send.disabled=true
       accept(new File([movie],'two-shots.mp4',{type:'video/mp4'})).finally(()=>{if(v===version&&rights.checked&&!result.hidden)send.disabled=false})
     }
     say('Silent preview ready. Download to keep it.')
    }catch(error){
      await out.cancel().catch(()=>{})
      if(v===version)say(error instanceof Error&&error.message.startsWith('Output check failed')?error.message:'Export stopped. No file was saved. Check the clip or try desktop Chrome.')
    }finally{c.width=0;if(v===version){rights.disabled=false;save.disabled=!rights.checked}}
  }
 }catch(err){
   cleanup()
   if(v===version){release=()=>{};clear();say(err instanceof Error&&/^(Choose|Use |This browser|This file|Cannot)/.test(err.message)?err.message:'Cannot read these files. Try a valid JPEG or PNG and an MP4 video.')}
 }
}
photo.onchange=clip.onchange=load
swap.onclick=()=>{reverse=!reverse;void load()}
el('clear').onclick=()=>{photo.value=clip.value='';reverse=false;clear();say('Edit cleared from this tab.')}
const wipe=()=>el('clear').click()
window.addEventListener('pagehide',wipe)
return ()=>{window.removeEventListener('pagehide',wipe);clear();root.replaceChildren()}
}
