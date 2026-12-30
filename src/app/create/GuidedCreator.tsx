import {ReferencePace} from './ReferencePace';
import {SeriesPlan} from './SeriesPlan';
import {SeriesDefaults} from './SeriesDefaults';
import {Modes,ProducerReview} from './ProducerReview';
import {followUp,type Mode} from './producerPolicy';
import { useEffect, useState } from 'react';
import { GuestMemory } from './GuestMemory';
import BriefCount from '../BriefCount';
import { validBrief } from '../briefLimit';
import { guidedProject, makeGuidance, type CreatorBrief } from './guidedBrief';
import type { Project } from './local';

export default function GuidedCreator({ apply, disabled, workspace, current, pending, restore }: {
  current?: Project; pending?:(hide:boolean)=>void; restore?:(p:Partial<Project>)=>void;
  workspace?:{actor:string;id:string};
  apply: (draft: Partial<Project>) => void;
  disabled: boolean;
}) {
  const [brief, setBrief] = useState<CreatorBrief>({
    topic: '', audience: '', objective: 'teach', time: 'short', production: 'text', detail: '',
  });
  const [scope,setScope]=useState<"motion"|"mixed"|"unspecified">("unspecified");
  const [mode,setMode]=useState<Mode>("Work with me");
  const [show, setShow] = useState(false);
  const [selection, select] = useState<number | null>(null);
  const [ending, setEnding] = useState('');
  const [hook, setHook] = useState('');
  const [lost, setLost] = useState(false);
  useEffect(() => {
    if (location.hash !== '#studio-idea') return;
    history.replaceState(history.state, '', location.pathname + location.search);
    try {
      const raw = sessionStorage.getItem('studio.handoff');
      sessionStorage.removeItem('studio.handoff');
      const data = JSON.parse(raw || 'null');
      const age = Date.now() - data.at;
      if (typeof data.topic !== 'string' || !validBrief(data.topic) ||
        !Number.isFinite(age) || age < 0 || age > 300000) throw Error();
      setBrief(old => ({ ...old, topic: data.topic }));
      setShow(false);
    } catch { setLost(true); }
  }, []);
  const guidance = makeGuidance(brief);
  const [resumable,offer] = useState(false);
  const [applied,mark] = useState(false);
  useEffect(()=>{pending?.(!applied);},[pending,applied,brief.topic,resumable]);
  const active = selection ?? guidance?.recommended ?? 0;
  function update(changes: Partial<CreatorBrief>) {
    if (changes.topic !== undefined) { mark(false); select(null); setHook(''); setEnding(''); setShow(false); }
    if(changes.production)setScope(changes.production==="footage"?"motion":"unspecified");
    setBrief((old) => ({ ...old, ...changes }));
  }
  return (
    <details className="guidedCreator" open={!workspace}>
      <summary><span>{workspace?'Start with an idea':applied?'Edit your idea':show?'2 of 3 · Review your scenes':'1 of 3 · What’s your video about?'}</span><small>{workspace?'New plan for this project':'Guest editor'}</small></summary>
      <fieldset disabled={disabled}>
        {lost && !brief.topic && <p role="status">Your idea could not be restored. Type it below to continue.</p>}
        {workspace && <p>Review your idea before replacing this draft.</p>}
        {!workspace && !brief.topic && !resumable && <button type="button" onClick={()=>{
          update({topic:'Why do canals have paths beside them?'});
          document.getElementById('producer-topic')?.focus();
        }}>Try the canal example</button>}
        <label>
          Your topic
          <textarea rows={brief.topic.length>70?6:3} style={{height:"auto",minHeight:"5em"}} id="producer-topic" value={brief.topic} aria-invalid={!!brief.topic.trim() && !validBrief(brief.topic)} aria-describedby="topic-count" placeholder="e.g. Hidden Britain, cars or cafes"
            onChange={(e) => update({ topic: e.target.value })} />
        </label>
        <BriefCount value={brief.topic} id="topic-count" />
        {(!show || workspace) && <button type="button" className="primary" disabled={!guidance} onClick={() => {
          setShow(true);
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => {
            const target = document.getElementById('starting-scenes');
            target?.focus({preventScroll:true});
            target?.scrollIntoView?.({block:'start'});
          });
        }}>
          Show my starting plan
        </button>}
        {guidance?.needsAnswer && <p role="status">You can review the outline now. Add a checked answer before making the video.</p>}
        {current && <GuestMemory data={{brief,active,hook,ending,scope,mode,show,applied}} current={current} offer={offer}
          resume={x=>{
            setBrief(x.brief); select(x.active); setHook(x.hook); setEnding(x.ending); setScope(x.scope); setMode(x.mode); setShow(x.show);
            mark(!!x.project); if(x.project)restore?.(x.project);
          }}/>}
        <details className="briefOptions"><summary>Audience, facts, media and direction</summary>
        <SeriesPlan workspace={workspace} initial={brief.topic.length<=64?brief.topic:''} apply={plan=>{
          update({topic:plan.topic,audience:plan.audience,objective:plan.objective,detail:plan.detail});
          setHook(plan.opening);setEnding(plan.ending);setShow(true);
          requestAnimationFrame(()=>{const el=document.getElementById('starting-scenes');el?.focus({preventScroll:true});el?.scrollIntoView({block:'start'});});
        }}/>
        <div className="guidedOptions">
          <label>
            Who is it for? <span>(you can change this)</span>
            <input value={brief.audience} maxLength={80} placeholder="Curious newcomers"
              onChange={(e) => update({ audience: e.target.value })} />
          </label>
          <label>
            What do you want to do?
            <select value={brief.objective} onChange={(e) => { update({ objective: e.target.value as CreatorBrief['objective'] }); select(null); }}>
              <option value="teach">Teach something</option>
              <option value="document">Share a perspective</option>
              <option value="invite">Start a conversation</option>
            </select>
          </label>
          <label>
            Time available each week
            <select value={brief.time} onChange={(e) => update({ time: e.target.value as CreatorBrief['time'] })}>
              <option value="short">About 30 minutes</option>
              <option value="medium">About 1–2 hours</option>
              <option value="long">About 3 hours or more</option>
            </select>
          </label>
          <label>
            How would you like to make it?
            <select value={brief.production} onChange={(e) => update({ production: e.target.value as CreatorBrief['production'] })}>
              <option value="text">Text only, no voice</option>
              <option value="voice">Use my own voice recording</option>
              <option value="footage">Use my own footage</option>
            </select>
          </label>
        </div>

        <label>
          {followUp(brief)||"A fact or offer detail you can verify"} <span>{guidance?.needsAnswer ? "(answer needed)" : "(optional)"}</span>
          <input value={brief.detail} maxLength={64} placeholder="Your own checked detail"
            onChange={(e) => update({ detail: e.target.value })} />
        </label>
        {followUp(brief)&&<small>Type one true detail or leave this blank for a neutral introduction. No invented offers.</small>}
        <ReferencePace value={brief.seconds} change={seconds=>{mark(false);update({seconds})}}/>
        <Modes mode={mode} setMode={setMode}/>
        <SeriesDefaults workspace={workspace} mode={mode} change={setMode} closing={setEnding}/>
        </details>
        {show && guidance && (
          <div className="guidedResults">
            <div id="starting-scenes" tabIndex={-1} className="sceneReview" style={{scrollMarginTop:24}}>
              {!workspace && <button type="button" onClick={()=>{setShow(false);document.getElementById('producer-topic')?.focus()}}>Back to my idea</button>}
              <strong style={{display:"block"}}>{workspace?"Your three scenes":"2 of 3 · Your three scenes"}</strong>
              {guidance.fullBrief !== guidance.topic && <div style={{overflowWrap:'anywhere'}}>
                <details><summary>Original brief and audience</summary>
                  <p>Working title · {guidance.topic}</p>
                  <p style={{whiteSpace:'pre-wrap'}}>{guidance.fullBrief}</p>
                  <p>For {guidance.audience}</p>
                  <small>The brief stays in this planner. Only the short title and scene text go into your draft.</small>
                </details>
              </div>}
              <ol aria-live="polite">{guidedProject(brief,active,hook,ending)?.words?.map((line,i)=><li key={i}>{line || 'Add a checked answer before continuing.'}</li>)}</ol>
              {guidance.canal && !guidance.detail && <small><a target="_blank" rel="noopener noreferrer" href="https://canalrivertrust.org.uk/support-us/our-campaigns/stay-kind-slow-down/towpaths-for-everyone">Source · Canal &amp; River Trust</a></small>}
              {guidance.question && !guidance.canal && <label>Your checked answer
                <textarea rows={3} maxLength={64} value={brief.detail} onChange={e=>update({detail:e.target.value})}/>
              </label>}
            </div>
            <details className="briefOptions"><summary>Change direction, opening or ending</summary>
            <fieldset className="guidedDirections">
              <legend>Choose your channel direction</legend>
              {guidance.directions.map((direction, i) => (
                <label className="guidedDirection" key={direction.name}>
                  <input type="radio" name="creator-direction" checked={active === i} onChange={() => { select(i); setHook(''); setEnding(''); }} />
                  <span><strong>{direction.name}</strong>{i === guidance.recommended && <em> Recommended</em>}
                    {active === i && <span>{direction.rationale}</span>}

                  </span>
                </label>
              ))}
            </fieldset>
            <details className="briefOptions"><summary>Weekly plan and episode ideas</summary>
            <div className="guidedSummary">
              <p><strong>Suggested format</strong><br />{guidance.format}</p>
              <p><strong>A manageable week</strong><br />{guidance.plan}</p>
            </div>
            {brief.production !== 'text' && (
              <p>The starter preview is silent. Use the full editor to add your own {brief.production === 'voice' ? 'WAV recording' : 'footage'} after confirming your rights.</p>
            )}
            <p>For {guidance.audience}. These are template ideas, not researched facts or evidence of demand. Check sources and permissions before sharing.</p>
            <ul>{guidance.directions[active].ideas.map(idea => <li key={idea}>{idea}</li>)}</ul>
            </details>
            <label>
              Opening hook <span>(optional edit)</span>
              <input maxLength={64} value={hook} placeholder={guidance.directions[active].hook}
                onChange={(e) => setHook(e.target.value)} />
            </label>
            <div className="sceneReview" aria-live="polite">
              <label>
                Final line <span>(optional edit)</span>
                <input maxLength={64} value={ending} placeholder={guidedProject(brief, active, hook)?.words?.[2]}
                  onChange={(e) => setEnding(e.target.value)} />
              </label>
              <small>Answer your opening question or give viewers one useful next step.</small>
              <small style={{display:"block"}}>{scope==="unspecified"?"Check facts and permissions before sharing. This silent draft uses illustrations.":"This is an outline. Your media requirements remain in effect."}</small>
            </div>
            </details>
            {!guidance.needsAnswer && <ProducerReview simple={!workspace} key={JSON.stringify([brief,active,hook,ending,mode,scope])} scope={scope} setScope={setScope} mode={mode} brief={brief}
              words={guidedProject(brief,active,hook,ending)?.words || []} setClose={setEnding} apply={()=>{
                const draft=guidedProject(brief,active,hook,ending);
                if(draft){mark(true);apply(draft);}
              }}/>}
            {scope==="unspecified"&&<p>Applying a plan changes the title, scenes, format and four post notes. Undo restores the previous draft.</p>}
          </div>
        )}
      </fieldset>
    </details>
  );
}
