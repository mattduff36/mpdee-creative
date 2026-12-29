import { useEffect, useRef } from 'react';
import { BRIEF_LIMIT, briefLength } from './briefLimit';

export default function BriefCount({value, id}: {value: string; id: string}) {
  const size = briefLength(value);
  const extra = size - BRIEF_LIMIT;
  const notice = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const field = document.querySelector<HTMLTextAreaElement>('textarea[aria-describedby="'+id+'"]');
    const v = window.visualViewport;
    if (!field || !v) return;
    let frame=0;
    function align(){
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        if (!v || !field || document.activeElement!==field) return;
        const action=notice.current?.nextElementSibling;
        if(!action)return;
        const top=field.getBoundingClientRect().top;
        const bottom=action.getBoundingClientRect().bottom;
        const header=document.querySelector<HTMLElement>('header.site-header');
        const edge=header && ['sticky','fixed'].includes(getComputedStyle(header).position)
          ? header.getBoundingClientRect().bottom : 0;
        const start=Math.max(v.offsetTop,edge)+12, end=v.offsetTop+v.height-12;
        if(bottom>end||top<start){
          window.scrollBy({top:bottom-top>end-start?bottom-end:top-start,behavior:'instant'});
        }
      });
    }
    v.addEventListener('resize',align);
    field.addEventListener('focus',align);
    align();
    return ()=>{cancelAnimationFrame(frame);v.removeEventListener('resize',align);field.removeEventListener('focus',align);};
  },[id, value]);
  return <span ref={notice} id={id} style={{display:'block', fontSize:'0.9rem', lineHeight:1.5, marginBottom:8}}>
    <span>{size} / {BRIEF_LIMIT} characters</span>
    <span role="status" aria-live="polite" aria-atomic="true" style={{display:'block',fontWeight:600}}>
      {extra > 0 ? 'Your text is still here. Remove '+extra+' character'+(extra===1?'':'s')+' to continue.'
        : size === BRIEF_LIMIT ? 'You’ve reached the limit.' : ''}
    </span>
  </span>;
}
