import { useEffect, useRef } from 'react';
import { BRIEF_LIMIT, briefLength } from './briefLimit';

export default function BriefCount({value, id}: {value: string; id: string}) {
  const size = briefLength(value);
  const extra = size - BRIEF_LIMIT;
  const notice = useRef<HTMLSpanElement>(null);
  const over = extra > 0;
  useEffect(() => {
    if (over) notice.current?.scrollIntoView?.({block:'nearest'});
  }, [over]);
  return <span ref={notice} id={id} style={{display:'block', fontSize:'0.9rem', lineHeight:1.5, marginBottom:8, scrollMarginBottom:16}}>
    <span>{size} / {BRIEF_LIMIT} characters</span>
    <span role="status" aria-live="polite" aria-atomic="true" style={{display:'block',fontWeight:600}}>
      {extra > 0 ? 'Your text is still here. Remove '+extra+' character'+(extra===1?'':'s')+' to continue.'
        : size === BRIEF_LIMIT ? 'You’ve reached the limit.' : ''}
    </span>
  </span>;
}
