'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import TeamFilm,{type FilmStatus,briefs} from '../TeamFilm';
type View='invite'|'access'|'return'|'choice'|'examples'|'own'|'review';
type Props={
 statusUpdate:(film:FilmStatus|null)=>void;
 signed:boolean; actor:string; film?:FilmStatus; checked:boolean; invited:boolean;
 invite:string; change:(v:string)=>void; message:string; busy:boolean;
 act:(op:string,subject?:string,idea?:string)=>void;
};
const arrow=<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>;
const mark=<svg className="introart" aria-hidden="true" viewBox="0 0 88 66" stroke="#10254a" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round" fill="none"><g transform="rotate(-8 39 35)"><rect x="5" y="15" width="60" height="43" rx="8" fill="#88f3d0"/><path d="M5 29h60M17 29l9-14m6 14 9-14m6 14 9-14"/></g><rect x="17" y="24" width="57" height="39" rx="7" fill="white"/><path d="M41 35v17l14-8.5Z" fill="#2654ce"/><path d="M74 3v9m-4.5-4.5h9M80 18h6m-3-3v6"/></svg>;
const cards=<svg aria-hidden="true" className="art" viewBox="0 0 48 48" fill="none" stroke="#153569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="8" width="31" height="26" rx="4" fill="#80f2cd" transform="rotate(-10 20 21)"/><rect x="11" y="13" width="33" height="27" rx="4" fill="white"/><path d="M24 21v11l9-5.5Z" fill="#80f2cd"/></svg>;
const pencil=<svg aria-hidden="true" className="art" viewBox="0 0 48 48" fill="none" stroke="#153569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 39q10-6 14-2t23 0" stroke="#80f2cd" strokeWidth="6"/><path d="M10 34l3-10L32 5q2-2 4 0l4 4q2 2 0 4L21 32z" fill="white"/><path d="m13 24 8 8m7-23 8 8M10 34l1-4 3 3z" fill="#153569"/><path d="M28 9l4-4q2-2 4 0l4 4q2 2 0 4l-4 4z" fill="#80f2cd"/></svg>;
export default function Welcome({statusUpdate,signed,actor,film,checked,invited,invite,change,message,busy,act}:Props){
 const [page,setPage]=useState<View>(signed?'choice':'invite');
 const [idea,write]=useState('');
 const [topic,pick]=useState<keyof typeof briefs|null>(null);
 const [ok,approve]=useState(false);
 const [terms,setTerms]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const area=useRef<HTMLElement>(null);
 const status=signed&&film?.state!=='eligible';
 const canJoin=checked&&invited;
 const step=!signed?1:page==='review'?3:2;
 function go(next:View){approve(false);setPage(next)}
 function info(detail:boolean){setTerms(detail);dialog.current?.showModal()}
 useEffect(()=>{
  const title=area.current?.querySelector('h1');
  if(title){title.tabIndex=-1; title.focus({preventScroll:true})}
  if(area.current)delete area.current.dataset.typing;
  window.scrollTo(0,0);
 },[page,status]);
 const prev:View=page==='review'?(topic?'examples':'own'):signed?'choice':'invite';
 const warning=message&&!['Checking…','Check availability to sign in.','Private workspace opened.','Already registered? Sign in below without a code.'].includes(message)?message:'';
 const valid=idea.trim().length>=12&&idea.length<=300;
 return <div className="pilotWelcome">
 <header><Link prefetch={false} href="/" className="logo">MPDEE <span>Studio</span></Link><button onClick={()=>info(false)}>Help <span aria-hidden="true">ⓘ</span></button></header>
 <main ref={area} data-view={page} onFocusCapture={e=>{
   const el=e.target;
   if(!el.matches('input[type=password],textarea'))return;
   if(area.current)area.current.dataset.typing="yes";
   const position=()=>{if(document.activeElement===el&&innerWidth<=700)window.scrollBy({top:el.getBoundingClientRect().top-(visualViewport?.offsetTop||0)-48,behavior:'instant'})};
   requestAnimationFrame(position);setTimeout(position,350);
 }}>
 <fieldset disabled={busy} aria-busy={busy}>
 {!status&&page!=='invite'&&<div className="top">
 {page!=='choice'&&<button aria-label="Back" onClick={()=>go(prev)}>{arrow}</button>}
 <span>Step {step} of 3</span><div className="meter" aria-hidden="true">{[1,2,3].map(n=><i key={n} className={n<step?'past':n===step?'here':''}/>)}</div></div>}
 {page==='invite'&&<div className="welcome">{mark}<h1>Make your first video</h1>
 <p>Pick a topic or share an idea. Studio turns it into a private video with a voiceover and captions.</p>
 {!checked?(busy?<p>Checking access…</p>:<button className="go" onClick={()=>act('read')}>Check availability</button>):canJoin?
 <form onSubmit={e=>{e.preventDefault();if(invite.trim()&&invite.length<=64)go('access')}}>
 <label className="field" htmlFor="invite">Invitation code</label>
 <input id="invite" type="password" autoComplete="off" value={invite} onChange={e=>change(e.currentTarget.value)} placeholder="Enter your code" aria-describedby="problem"/>
 <div id="problem" role="alert">{invite.length>64?'Check your invitation code. It is too long.':''}</div>
 <button className="go" disabled={!invite.trim()||invite.length>64}>Get started {arrow}</button></form>:<p className="small">New accounts are closed. You can still use the free guest editor.</p>}
 <div className="sign">Already joined? <button className="link" onClick={()=>{change('');go('return')}}>Sign in</button></div></div>}
 {(page==='access'||page==='return')&&<div className="welcome"><h1>{page==='access'?'Save your place':'Welcome back'}</h1>
 <p>{page==='access'?'Create a passkey so you can come back for your video.':'Use your saved passkey to return to Studio.'}</p>
 <p className="small">Follow the prompt on your device, just like unlocking it. Keep your passkey synced. Studio cannot recover a lost one.</p>
 <button className="go" disabled={page==='access'&&(!canJoin||!invite.trim())} onClick={()=>act(page==='access'?'register':'login')}>{page==='access'?'Create passkey':'Sign in'} {arrow}</button>
 {page==='access'&&!invite&&<button className="link center" onClick={()=>go('invite')}>Enter your code again</button>}</div>}
 {status?<><h1>Your private video</h1>{film?<TeamFilm compact pauseStatus={busy} statusUpdate={statusUpdate} actor={actor} film={film} act={act}/>:<p>No film offer is available for this account.</p>}</>:signed&&<>
 {film?.replacement&&<p>Verified replacement request</p>}
 {page==='choice'&&<><h1>How would you like to start?</h1>
 <button className="choice" onClick={()=>go('examples')}>{cards}<span>Try an example<small>Pick a ready-made topic</small></span>{arrow}</button>
 <button className="choice" onClick={()=>{pick(null);go('own')}}>{pencil}<span>Use my own idea<small>Describe it in a sentence</small></span>{arrow}</button></>}
 {page==='examples'&&<><h1>Choose a topic</h1>{(Object.keys(briefs) as (keyof typeof briefs)[]).map(k=>{
 const [tag,q]=briefs[k].split(' · ');return <button className="choice topic" key={k} onClick={()=>{pick(k);go('review')}}><span><small>{tag}</small>{q}</span>{arrow}</button>})}</>}
 {page==='own'&&<><h1>What’s your idea?</h1><textarea aria-label="Your video idea" rows={3} value={idea} placeholder="Why do British canals have towpaths?" aria-describedby="advice count" onChange={e=>{write(e.target.value);approve(false)}}/>
 <div className="meta"><span id="advice">Keep personal details out.</span><span id="count" aria-live="polite">{idea.trim().length<12?'12 characters minimum':idea.length+' / 300'}</span></div>
 {idea.length>300&&<p role="alert">Shorten your idea to 300 characters.</p>}
 <button className="go" disabled={!valid} onClick={()=>go('review')}>Review my idea {arrow}</button>
 <p className="hint">Choose a fact we can show. No links or coffee demos.</p></>}
 {page==='review'&&<><h1>Ready to make your video?</h1><p className="idea">{topic?briefs[topic]:idea.trim()}</p>
 <div className="edit"><span>One private video</span><button className="link" onClick={()=>go(prev)}>{topic?'Change topic':'Edit idea'}</button></div>
 <p className="hint">Studio uses OpenAI and Pixabay. An AI operator checks and delivers privately without human review. Check the facts before sharing.</p>
 <div className="agree"><input type="checkbox" id="ok" checked={ok} onChange={e=>approve(e.target.checked)}/><div><label htmlFor="ok">I agree to AI processing and the </label><a href="#terms" onClick={e=>{e.preventDefault();info(true)}}>pilot terms</a>.</div></div>
 <button className="go" disabled={!ok||(!topic&&!valid)} onClick={()=>{approve(false);act('film',topic||'original',topic?undefined:idea.trim())}}>Request my video {arrow}</button></>}
 </>}
 <p role="status">{busy?'Checking…':warning}</p>
 {signed&&<button className="link center" onClick={()=>act('logout')}>Sign out</button>}
 </fieldset>
 </main>
 <footer><a href="/create/privacy">Privacy</a><a href={signed?'/create':'/create/first'}>{signed?'Editor and account settings':'Free guest editor'}</a></footer>
 <dialog ref={dialog} aria-labelledby="dialogTitle"><article><h2 id="dialogTitle">{terms?'Pilot terms':'How it works'}</h2>
 {!terms&&<p>Enter your one-use invitation code and create a passkey. Already joined? Choose Sign in and use your saved passkey.</p>}
 <h2>Your video</h2><p>One private request per invitation. Production can take time and may be held for review. Return here to check progress. A verified production failure may qualify for a replacement. Removing a request does not restore your allowance.</p>
 <h2>AI processing</h2><p>MPDEE processes your choice with OpenAI and Pixabay. An AI operator can read your request, check facts, start production, review and deliver your video privately without human review. AI can make mistakes. Check the facts, footage and rights before sharing. Nothing is posted automatically.</p>
 <p><a href="/create/privacy" target="_blank" rel="noreferrer">Privacy and data handling</a></p></article>
 <button className="go" onClick={()=>dialog.current?.close()}>Close</button></dialog>
 </div>
}
