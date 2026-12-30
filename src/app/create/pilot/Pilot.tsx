'use client';
import Link from 'next/link';
import Cloud from '../Cloud';
import {initial} from '../local';

export default function Pilot(){
  return <main className="maker easyStart" onFocusCapture={event=>{
    const field=event.target;
    if(!field.matches('input[type=password],textarea'))return;
    const place=()=>{
      if(document.activeElement===field && window.innerWidth<=700){
        const top=field.getBoundingClientRect().top-(window.visualViewport?.offsetTop||0);
        window.scrollBy({top:top-56,behavior:'instant'});
      }
    };
    requestAnimationFrame(place);
    window.setTimeout(place,350);
  }}>
    <header><Link href="/" prefetch={false}>MPDEE <strong>Studio</strong></Link><a href="/create/privacy">Privacy</a></header>
    <h1>Your private film</h1>
    <p>Invitation only · One private AI film. Nothing is posted.</p>
    <Cloud pilot draft={initial()} blocked={false} open={()=>{}} tag={()=>{}} apply={()=>{}} onAccount={()=>{}}/>
    <p><a href="/create/first">Back to the free guest editor</a></p>
  </main>
}
