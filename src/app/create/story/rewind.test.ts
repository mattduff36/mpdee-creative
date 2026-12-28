import {expect,test} from '@jest/globals';
import {rewind} from './play';
test('preview cleanup cannot discard the recording seek listener',async()=>{
 const video=Object.assign(new EventTarget(),{currentTime:4,seeking:true,readyState:2,onseeked:null}) as unknown as HTMLVideoElement;
 const done=rewind(video,new AbortController().signal);
 video.onseeked=null;
 Object.assign(video,{seeking:false});
 video.dispatchEvent(new Event('seeked'));
 await expect(done).resolves.toBeUndefined();
});
test('abort ends a pending rewind',async()=>{
 const video=Object.assign(new EventTarget(),{currentTime:4,seeking:true,readyState:2}) as unknown as HTMLVideoElement;
 const c=new AbortController();
 const pending=rewind(video,c.signal);
 c.abort();
 await expect(pending).rejects.toThrow('Cancelled');
});
