'use client';
import { useState } from 'react';
import './idea.css';
import BriefCount from './BriefCount';
import { validBrief } from './briefLimit';

export default function IdeaStart() {
  const [topic, edit] = useState('');
  const [blocked, warn] = useState(false);
  return (
    <section className="ideaStart" aria-labelledby="hero-title">
      <div className="ideaInner">
        <strong className="ideaStamp">MPDEE STUDIO　 /　 FREE BETA</strong>
        <h1 id="hero-title">Start with <em>one idea.</em></h1>
        <p>Describe your idea for a free, silent illustrated short. Review three scenes, edit and download. AI production is invitation-only.</p>
        <form onSubmit={event => {
          event.preventDefault();
          if (!validBrief(topic)) return;
          try {
            sessionStorage.setItem('studio.handoff', JSON.stringify({ topic, at:Date.now() }));
            location.assign('/create/first#studio-idea');
          } catch { warn(true); }
        }}>
          <label htmlFor="studioTopic">I want to make a video about…</label>
          <textarea id="studioTopic" aria-describedby="idea-count" aria-invalid={!!topic.trim() && !validBrief(topic)} rows={topic.length>70?5:2} value={topic}
            onChange={e=>edit(e.target.value)} placeholder="Type your idea here" />
          <BriefCount id="idea-count" value={topic} />
          <div className="ideaLine">
            <button type="submit" disabled={!validBrief(topic)}>Plan my video　→</button>
            <button type="button" onClick={()=>edit('Why do canals have paths beside them?')}>Try the canal example</button>
          </div>
        </form>
        {blocked && <p role="alert">This tab cannot carry your idea over. Copy it, then <a href="/create/first">open the guided editor</a>.</p>}
        <p className="ideaFine">Save text by choice in this tab · Post manually<br/>Add your own footage or voice in the full editor.</p>
        <nav aria-label="Choose your starting point">
          <a href="/create/first"><strong>Make your first video</strong><span>New to video? Follow a guided example.</span></a>
          <a href="/create/business"><strong>Create a brand video</strong><span>Show an offer with your details and photos.</span></a>
          <a href="/create#sourceHeading"><strong>Full editor &amp; uploads</strong><span>Bring your footage, trim it and prepare posts.</span></a>
        </nav>
        <p className="ideaFine"><a href="/create/story">Edit a longer story with timed captions</a> · <a href="/excel">Free Excel lessons</a></p>
      </div>
    </section>
  );
}
