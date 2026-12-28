import {container,makeRecorder} from '../recording';
import {paint,type Film} from './paint';
export async function playStory(canvas:HTMLCanvasElement,film:Film,video:HTMLVideoElement|undefined,
  voice:AudioBuffer|undefined,record:boolean,signal:AbortSignal,progress:React.Dispatch<number>){
  const parts:Blob[]=[];
  let context:AudioContext|undefined,stream:MediaStream|undefined,rec:MediaRecorder|undefined;
  let req=0,total=0,reason='',timer=0;
  const stop=()=>{if(document.hidden)reason='Return to this tab and retry.'};
  document.addEventListener('visibilitychange',stop);
  try{
    if(voice){context=new AudioContext();await context.resume()}
    if(video){
      video.muted=true;
      video.loop=false;
      await rewind(video,signal);
    }
    if(signal.aborted)throw Error('Cancelled.');
    paint(canvas,film,0,video);
    if(record)stream=canvas.captureStream(24);
    let audio:AudioBufferSourceNode|undefined;
    if(context&&voice){
      audio=context.createBufferSource(); audio.buffer=voice;
      if(stream){
        const out=context.createMediaStreamDestination();
        audio.connect(out);stream.addTrack(out.stream.getAudioTracks()[0]);
      }else audio.connect(context.destination);
    }
    if(stream){
      rec=makeRecorder(stream,2900000);
      rec.ondataavailable=e=>{
        total+=e.data.size;
        if(total>32*1048576){reason='Export exceeded 32 MiB. Shorten the film.';return}
        if(e.data.size)parts.push(e.data);
      };
      rec.onerror=()=>{reason='Recording failed. Try another browser.'};
    }
    if(video)await video.play();
    if(signal.aborted)throw Error('Cancelled.');
    rec?.start(500);
    audio?.start();
    const start=performance.now();
    await new Promise<void>((ok,fail)=>{
      timer=window.setTimeout(()=>fail(Error('Playback stalled. Retry with the tab in view.')),film.duration*1000+5000);
      let mark=-1;
      function next(){
        const t=(performance.now()-start)/1000;
        if(signal.aborted||reason||document.hidden){fail(Error(reason||'Cancelled.'));return}
        if(video && Math.abs(video.currentTime-t)>.35){fail(Error('Background fell behind. Use a smaller video.'));return}
        const n=Math.floor(t*24);
        if(n!==mark){
          try{paint(canvas,film,Math.min(t,film.duration-.005),video)}catch{fail(Error('Unable to draw the frame.'));return}
          mark=n;
          if(n%4===0)progress(t);
        }
        if(t>=film.duration)ok();
        else req=requestAnimationFrame(next);
      }
      next();
    });
    if(rec){
      const r=rec;
      await new Promise<void>((ok,fail)=>{
        const limit=setTimeout(()=>fail(Error('Recorder did not finish.')),6000);
        r.onstop=()=>{clearTimeout(limit);ok()};
        r.stop();
      });
      if(!total||reason||signal.aborted)throw Error(reason||'Export cancelled.');
      const blob=new Blob(parts,{type:r.mimeType});
      const ext=await container(blob);
      return new File([blob],'story.'+ext,{type:'video/'+ext});
    }
    return null;
  }finally{
    document.removeEventListener('visibilitychange',stop);
    clearTimeout(timer);
    cancelAnimationFrame(req);
    if(rec?.state==='recording')rec.stop();
    stream?.getTracks().forEach(track=>track.stop());
    if(video)video.pause();
    await context?.close();
  }
}

// Preview cleanup owns onseeked. Recording needs an independent listener.
export async function rewind(video:HTMLVideoElement,signal:AbortSignal){
  await new Promise<void>((ok,fail)=>{
    const finish=(error?:Error)=>{
      clearTimeout(limit);
      video.removeEventListener('seeked',ready);
      signal.removeEventListener('abort',cancel);
      if(error)fail(error);else ok();
    };
    const ready=()=>{
      if(!video.seeking && video.currentTime<.04 && video.readyState>=2)finish();
    };
    const cancel=()=>finish(Error('Cancelled.'));
    const limit=setTimeout(()=>finish(Error('The video did not rewind.')),5000);
    if(signal.aborted){cancel();return}
    video.addEventListener('seeked',ready);
    signal.addEventListener('abort',cancel,{once:true});
    try{video.currentTime=0;ready()}catch{finish(Error('The video did not rewind.'))}
  });
}
