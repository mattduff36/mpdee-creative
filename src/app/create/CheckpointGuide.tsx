import { useState } from 'react';
import { checkpoints, worksheet } from './checkpoints';
import { download } from './local';
import type { Entry } from './Journal';

export function CheckpointGuide({row}: {row:Entry}) {
  const [clock,setClock]=useState('');
  const [now,refresh]=useState(0);
  const checks=checkpoints(row.date,clock,now);
  return <details>
    <summary>Plan checks at 24, 48 and 72 hours</summary>
    <p>Use the actual time this post went live in UTC. Check within 15 minutes either side. Leave missed figures blank. Times stay on this page until you download a worksheet.</p>
    <label>Publication time (UTC)
      <input type="time" value={clock} onChange={e=>{setClock(e.target.value);refresh(Date.now())}}/>
    </label>
    {clock && !checks.length && <p role="alert">Check the time and date. The post must already be live.</p>}
    {!!checks.length && <>
      <p>As of {new Date(now).toISOString().slice(0,16).replace('T',' ')} UTC</p>
      <ul>{checks.map(c=><li key={c.hours}>{c.hours}h · {c.utc.slice(0,16).replace('T',' ')} UTC · {c.state}</li>)}</ul>
      <button type="button" onClick={()=>refresh(Date.now())}>Refresh times</button>
      <button type="button" onClick={()=>{
        const data = worksheet(row, clock, now);
        if (data) download(new Blob([data], { type: 'text/csv' }), 'manual-checks-' + row.network + '.csv');
      }}>Download check sheet</button>
      <p>The sheet includes the post link. Enter cumulative counts from the platform and compare posts at the same age on the same channel. These checks run manually. No reminders or uploads.</p>
    </>}
  </details>
}
