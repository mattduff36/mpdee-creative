import { cuts } from './direction';
import { formats, type Project } from './local';

export function coverTimes(p: Project) {
  const boundaries = cuts(p);
  return [0, 1, 2].map(i => Math.round(1000 * (boundaries[i] + .53 * (boundaries[i+1] - boundaries[i]))) / 1000);
}

// Decode the actual export. Never seek in the original upload or send a URL to a server.
export async function coverFrame(clip: File, p: Project, index: number, signal: AbortSignal, selected?:number) {
  if (signal.aborted || ![0,1,2].includes(index) || !clip.size || clip.size > 64*1048576)
    throw Error('Cover unavailable');
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const url = URL.createObjectURL(clip);
  const event = (name: 'loadeddata' | 'seeked') => new Promise<void>((resolve,reject)=>{
    const fail = () => done(false);
    const ok = () => done(true);
    const timer = setTimeout(fail, 6000);
    function done(success:boolean) {
      clearTimeout(timer);
      video.removeEventListener(name,ok);
      video.removeEventListener('error',fail);
      signal.removeEventListener('abort',fail);
      if(success) resolve();
      else reject(Error('Frame could not be decoded'));
    }
    video.addEventListener(name,ok);
    video.addEventListener('error',fail);
    signal.addEventListener('abort',fail,{once:true});
    if(signal.aborted) fail();
  });
  try {
    const ready = event('loadeddata');
    video.src = url;
    await ready;
    const [width,height]=formats[p.ratio];
    if(video.videoWidth!==width || video.videoHeight!==height || signal.aborted) throw Error('Unexpected frame size');
    const seconds=selected??coverTimes(p)[index];
    if(!Number.isFinite(seconds)||seconds<0||seconds>=p.end-p.start)throw Error('Invalid cover selection');
    const seek=event('seeked');
    video.currentTime=seconds;
    await seek;
    if(Math.abs(video.currentTime-seconds)>.15 || signal.aborted) throw Error('Wrong frame');
    const canvas=document.createElement('canvas');
    canvas.width=width; canvas.height=height;
    const ctx=canvas.getContext('2d');
    if(!ctx) throw Error('No canvas');
    ctx.drawImage(video,0,0);
    const image=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));
    if(signal.aborted || image?.type!=='image/jpeg' || !image.size) throw Error('No JPEG preview');
    return {image,seconds};
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
