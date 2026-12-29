import {useEffect,useRef,useState,type Dispatch} from 'react';
import {blank,channels,parseSeries,purposes,suggest,validSeries,type Series} from './seriesEvidence';

type Prompt={topic:string;audience:string;detail:string;opening:string;ending:string;objective:'teach'|'document'|'invite'};
export function SeriesPlan({initial,apply,workspace}:{workspace?:{actor:string;id:string};initial:string;apply:Dispatch<Prompt>}){
 const [strategy,set]=useState<Series>(blank);
 const [topic,edit]=useState(initial),[question,ask]=useState(''),[fact,check]=useState(''),[step,explain]=useState(''),[reveal,change]=useState('');
 const [note,say]=useState(''), [files,read]=useState<string[]>([]),[agree,confirm]=useState(false),[busy,wait]=useState(false);
 const [first,choose]=useState<'question'|'result'|null>(null);
 const active=useRef(0);
 const [sourceLabel,labelSource]=useState(''),[sourceCopy,setCopy]=useState('');
 const [permitted,permit]=useState(false),[selected,pick]=useState(''),[verified,verify]=useState(false);
 const [checkedAt,stamp]=useState('');
 const lines=Array.from(new Set(sourceCopy.split(/\r?\n/).map(x=>x.trim()).filter(x=>x.length>=4&&x.length<=64&&!/[\p{C}<>]|https?:|www\.|@/iu.test(x))));
 const suitable=sourceLabel.trim().length>=2&&sourceLabel.length<=70&&!/[\p{C}<>@]|https?:|www\./iu.test(sourceLabel)&&sourceCopy.length<=1200&&lines.includes(selected);
 function resetProof(){verify(false);stamp('')}
 function forgetSource(){resetProof();labelSource('');setCopy('');pick('');permit(false)}
 function resetContext(){clear();forgetSource()}

 const valid=validSeries(strategy);
 const deviceRun=useRef<AbortController|null>(null);
 const [version,setVersion]=useState(''),[damaged,flag]=useState(false);
 useEffect(()=>()=>{active.current++;deviceRun.current?.abort()},[]);
 async function device(action:'save'|'open'|'remove'){
  if(!workspace||busy||deviceRun.current)return;
  if(action==='open'&&!window.confirm('Restore the series for this project? If a copy exists this clears the series form, including episode lines, sources and result sheets. Already applied drafts stay unchanged.'))return;
  if(action==='remove'&&!window.confirm('Erase only the encrypted series settings for this project in this browser? Your open form stays unchanged.'))return;
  const run=new AbortController();deviceRun.current=run;
  const signal=run.signal;wait(true);say('Checking project access…');
  try{
   const {access}=await import('./device');signal.throwIfAborted();
   const store=(await access(workspace.actor,workspace.id)).series;
   signal.throwIfAborted();
   if(action==='open'){
    const result=await store.restore();signal.throwIfAborted();
    setVersion(result?.revision||'');flag(!!result&&'damaged' in result);
    if(!result){say('No series copy here. The form is unchanged.');return}
    if('damaged' in result){say('Cannot read this copy. Check the account before erasing damaged settings.');return}
    resetContext();set(result.rows);edit('');ask('');change('');check('');explain('');
    say('Series settings restored. Start a fresh episode.');
   }else{
    const result=action==='save'?await store.persist(strategy,version,signal):await store.remove(version,signal);
    signal.throwIfAborted();
    if(result==='changed'){say('Another copy exists or changed. Restore it before saving or removing.');return}
    if(result==='full'){say('Device limit reached. Remove another saved series first.');return}
    setVersion(result);flag(false);say(action==='save'?'Series settings saved in this browser.':'Device series copy erased. Open fields are unchanged.');
   }
  }catch{if(!signal.aborted)say('Could not confirm storage or access. Reopen the project and check before retrying.')}
  finally{if(!signal.aborted)wait(false);deviceRun.current=null}
 }
 function clear(){active.current++;read([]);confirm(false);choose(null);wait(false);say('')}
 async function load(input:HTMLInputElement,profile:boolean){
  const picks=Array.from(input.files||[]);input.value='';
  if(!picks.length)return;
  clear();const turn=active.current;wait(true);
  try{
   if(picks.length>(profile?1:4)||picks.some(f=>!f.name.toLowerCase().endsWith(profile?'.json':'.csv')||f.size>(profile?4096:65536)))throw Error('Check the file type, count and size.');
   const texts=await Promise.all(picks.map(f=>f.text()));
   if(turn!==active.current)return;
   if(profile){forgetSource();set(parseSeries(texts[0]));edit('');ask('');change('');check('');explain('');say('Series loaded. Add a fresh episode.');}
   else{read(texts);say(texts.length+' manual sheets loaded.');}
  }catch{if(turn===active.current)say('Could not open these files. Check their format and size.');}
  finally{if(turn===active.current)wait(false)}
 }
 let proposal:ReturnType<typeof suggest>;
 try{proposal=suggest(files,Date.now(),strategy.channel,agree)}catch{proposal={focus:'choice',reason:'Conflicting or invalid post checks. Remove the sheets or correct them first.'}}
 const lead=first??(proposal.focus==='choice'?'question':proposal.focus);
 const q=question.trim(),f=permitted?(verified&&suitable?selected:''):fact.trim(),s=step.trim();
 const words=[lead==='result'?reveal.trim():q,f,s||strategy.close];
 const ready=valid&&[topic.trim(),...words].every(v=>v.length>=4&&v.length<=64&&!/[\p{C}<>]/u.test(v))&&new Set(words.map(x=>x.toLowerCase())).size===3;
 function save(){
  if(!valid)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({version:'studio-series-1',strategy})],{type:'application/json'}));
  a.download='studio-series.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 }
 return <details className="briefOptions" style={{overflowWrap:'anywhere'}}><summary>Plan a returning series</summary>
 <p>Keep your audience and direction for next time. This local plan cannot connect accounts, spend credits or post.</p>
 <fieldset disabled={busy} style={{minWidth:0,padding:0,border:0}}>
 <label>Open a saved series · replaces these series fields<input type="file" accept=".json" onChange={e=>void load(e.currentTarget,true)}/></label>
 <div className="guidedOptions">
 <label>Series name<input value={strategy.series} onChange={e=>{resetContext();set({...strategy,series:e.target.value})}}/></label>
 <label>Series audience<textarea rows={2} value={strategy.audience} onChange={e=>{resetContext();set({...strategy,audience:e.target.value})}}/></label>
 <label>Compare results on<select value={strategy.channel} onChange={e=>{resetContext();set({...strategy,channel:e.target.value})}}>{channels.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Purpose<select value={strategy.purpose} onChange={e=>{resetContext();set({...strategy,purpose:e.target.value})}}>{purposes.map(x=><option key={x}>{x}</option>)}</select></label>
 </div>
 <label>Usual closing line (optional)<textarea rows={2} value={strategy.close} onChange={e=>set({...strategy,close:e.target.value})}/></label>
 <small>Use 2–48 characters for the name and 2–80 for the audience. Keep lines within 64 characters. Remove leading or trailing spaces.</small>
 <p>Downloads an unencrypted file containing only these five settings. Keep it private. No footage, episode text or results are included.</p>
 <button type="button" disabled={!valid||busy} onClick={save}>Download series settings</button>
 {workspace&&<div>
 <p>Optional encrypted copy of these five settings in this browser for this saved project. Access checks send account and project IDs. Up to 20 projects here. Clearing project device data removes this copy too.</p>
 <button type="button" disabled={!valid||damaged} onClick={()=>device('save')}>Save series on this device</button>
 <button type="button" onClick={()=>device('open')}>Restore series on this device</button>
 {version&&<button type="button" onClick={()=>device('remove')}>Erase series on this device</button>}
 </div>}
 <div aria-live="polite">{note&&<p>{note}</p>}</div>
 <label>Next episode title<textarea rows={2} value={topic} onChange={e=>edit(e.target.value)}/></label>
 <label>Viewer question<textarea rows={2} value={question} onChange={e=>ask(e.target.value)}/></label>
 <details><summary>Choose a line from my own website or brand notes</summary>
 <p>Use your own approved copy. Leave out contact details, links and private information. No page is fetched. Your selected line becomes part of the draft and may be saved with it. The source notes stay here until cleared or refreshed.</p>
 <label><input type="checkbox" checked={permitted} onChange={e=>e.target.checked?permit(true):forgetSource()}/> I can use this text in my video</label>
 {permitted&&<>
 <label>Source name or page heading<input value={sourceLabel} onChange={e=>{resetProof();labelSource(e.target.value)}}/></label>
 <label>Approved text, one complete fact per line<textarea rows={4} value={sourceCopy} aria-invalid={sourceCopy.length>1200} onChange={e=>{resetProof();pick('');setCopy(e.target.value)}}/></label>
 <p role="status">{sourceCopy.length}/1200. {sourceCopy.length>1200?'Shorten the text before choosing a fact.':'Use a source name of 2–70 characters. Only plain lines of 4–64 characters without links or email appear below.'}</p>
 {sourceCopy.length<=1200&&lines.slice(0,12).map(x=><label key={x} style={{display:"flex",alignItems:"center",gap:8,minHeight:44}}><input style={{width:21,height:21,minHeight:21,flexShrink:0}} type="radio" name="studio-brand-line" checked={selected===x} onChange={()=>{resetProof();pick(x)}}/> {x}</label>)}
 {lines.length>12&&<p>Showing the first 12 choices. Remove other lines to see more.</p>}
 <label><input type="checkbox" disabled={!suitable} checked={verified} onChange={e=>{verify(e.target.checked);stamp(e.target.checked?new Date().toISOString().slice(0,10):'')}}/> I checked this exact line is current and accurate</label>
 <button type="button" onClick={forgetSource}>Remove source and return to manual entry</button>
 </>}
 </details>
 {permitted?<p role="status">{verified&&suitable?'Checked by you on '+checkedAt+' UTC from '+sourceLabel.trim()+'. Review the copied line below.':'Select and check one line, or turn off website text to use a manual fact.'}</p>:<label>Checked result or fact<textarea rows={2} value={fact} onChange={e=>check(e.target.value)}/></label>}
 <label>Useful next step (overrides your usual closing line)<textarea rows={2} value={step} onChange={e=>explain(e.target.value)}/></label>
 <details><summary>Use past results to choose a new opening</summary>
 <label>Three or four completed Post checks.csv sheets · 64 KiB each<input type="file" multiple accept=".csv" onChange={e=>void load(e.currentTarget,false)}/></label>
 {!!files.length&&<><label><input type="checkbox" checked={agree} onChange={e=>{confirm(e.target.checked);choose(null)}}/> Same account, series, similar audience, format and length</label>
 <button type="button" onClick={clear}>Remove sheets</button></>}
 <p>Manual evidence only. A five percentage point difference suggests an experiment. Keep the format and audience similar for the next check.</p></details>
 <p role="status">{proposal.reason}</p>
 <label>Opening to try<select value={lead} onChange={e=>choose(e.target.value as 'result'|'question')}><option value="question">Question first</option><option value="result">Result first</option></select></label>
 {lead==='result'&&<label>Lead with the outcome<textarea rows={2} value={reveal} placeholder="What will viewers be able to do?" onChange={e=>change(e.target.value)}/></label>}
 <ol>{words.map((x,i)=><li key={i}>{x||'Add a line above'}</li>)}</ol>
 <small style={{display:"block",marginBottom:12}}>Use 4–64 characters per episode field and three different lines. Replaces the current planning text only. Changes here do not update a previously copied draft until you review again. Verify each claim before use.</small>
 <button type="button" disabled={!ready||busy} onClick={()=>apply({topic:topic.trim(),audience:strategy.audience,objective:strategy.purpose==='Teach a skill'?'teach':strategy.purpose==='Tell a story'?'document':'invite',opening:words[0],detail:words[1],ending:words[2]})}>Review these scenes</button>
 <button type="button" onClick={()=>{resetContext();set(blank);edit('');ask('');change('');check('');explain('')}}>Clear series fields</button></fieldset>
 </details>
}
