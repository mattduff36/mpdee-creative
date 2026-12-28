'use client';
import { Workflow, Hold, labels, type Rule } from '../Publishing';
import { useState, useEffect, useRef } from 'react';
import { instants, wall } from '../../lib/planClock';
import { download, destinations, Network, Project } from './local';
type Saved = { id: string; revision: number; data: Omit<Project, 'history' | 'id'> };
type Target = {
  service: string;
  channel: string | null;
  name: string;
  text: string;
  linked?: boolean;
  rule?: Rule;
};
type Plan = {
  id: string;
  project: string;
  revision: number;
  due: string;
  cancelled: string | null;
  payload: { title: string; zone: string; local: string; targets: Target[] };
};
type Board = { items: Plan[]; choices: { service: string; id: string; name: string }[] };
const network = (key: string) => destinations.find((n) => n.toLowerCase() === key)!;
const when = (timestamp: string) =>
  new Date(timestamp).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
function reminder(p: Plan) {
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const title = p.payload.title.replace(/[\u0000-\u001f\\,;]/g, ' ').slice(0, 26);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MPDEE//Private planner//EN',
    'BEGIN:VEVENT',
    'UID:' + p.id + '@mpdee-creative.co.uk',
    'DTSTAMP:' + stamp(new Date()),
    'DTSTART:' + stamp(new Date(p.due)),
    'DURATION:PT15M',
    'SUMMARY:Review draft - ' + title,
    'DESCRIPTION:Studio plan only. Check destinations before posting.',
    'CLASS:PRIVATE',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  download(new Blob([lines.join('\r\n')], { type: 'text/calendar' }), 'studio-reminder.ics');
}
export default function Calendar({
  actor,
  project,
  apply,
}: {
  actor: string;
  project?: Saved;
  apply: (notes: Partial<Project['notes']>) => void;
}) {
  const [board, display] = useState<Board>(),
    [message, say] = useState(''),
    [busy, work] = useState(false),
    [chosen, choose] = useState<Target[]>([]),
    [zone, setZone] = useState('Europe/London'),
    [local, date] = useState(''),
    [fold, select] = useState(-1),
    [accepted, agree] = useState(false);
  const lock = useRef(false),
    opId = useRef(0);
  const [zones, setZones] = useState(['Europe/London', 'UTC']);
  useEffect(() => {
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const list =
      (Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.(
        'timeZone',
      ) || [];
    setZones(Array.from(new Set(['Europe/London', 'UTC', device, ...list])));
    date(wall(Date.now() + 3600000, 'Europe/London'));
    return () => {
      opId.current++;
    };
  }, []);
  useEffect(() => {
    agree(false);
    choose([]);
  }, [project?.id, project?.revision]);
  const options = instants(local, zone),
    utc = options.length === 1 ? options[0] : options[fold];
  const valid =
    !!project?.data.title.trim() &&
    utc > Date.now() &&
    utc < Date.now() + 366 * 86400000 &&
    chosen.length > 0 &&
    chosen.every((t) => !!t.text.trim());
  function edit(next: Target[]) {
    agree(false);
    choose(next);
  }
  async function request(data: { action: string; [k: string]: unknown }) {
    if (lock.current) return;
    const current = ++opId.current;
    lock.current = true;
    work(true);
    say('Checking calendar…');
    try {
      const r = await fetch('/api/creator/buffer', {
        method: 'POST',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(18000),
        headers: { 'Content-Type': 'application/json', 'x-action': 'calendar', 'x-creator': actor },
        body: JSON.stringify(data),
      });
      if (current !== opId.current) return;
      if (!r.ok) {
        if ([401, 403].includes(r.status)) {
          display(undefined);
          edit([]);
        }
        say(
          r.status === 409
            ? 'Check for a time conflict, changed project or channel, or 20 saved plans. Refresh before retrying.'
            : r.status === 429
              ? 'Request limit reached. Wait before refreshing.'
              : r.status === 400
                ? 'Check your date, time and post text.'
                : 'Calendar unavailable. Reopen your account or use the export pack.',
        );
        return;
      }
      const response: Board = await r.json();
      if (current !== opId.current) return;
      display(response);
      const available: Board = response;
      const updated = chosen.map((t) =>
        t.channel &&
        !available.choices.some(
          (c) => c.id === t.channel && c.name === t.name && c.service === t.service,
        )
          ? { ...t, channel: null, name: 'Manual' }
          : t,
      );
      if (data.action !== 'plan' && updated.some((v, i) => v !== chosen[i])) {
        edit(updated);
        say(
          'A previously selected account is unavailable. Check the manual export selection and review again.',
        );
        return;
      }
      agree(false);
      if (data.action === 'plan') edit([]);
      say(
        data.action === 'plan'
          ? 'Private plan saved. Nothing has been scheduled or posted.'
          : data.action === 'cancel'
            ? 'Plan cancelled here. Remove any calendar file or provider draft separately.'
            : 'Calendar refreshed.',
      );
    } catch {
      say(
        'Result uncertain. Refresh the calendar before trying again. No posting request was made.',
      );
    } finally {
      lock.current = false;
      work(false);
    }
  }
  return (
    <details
      className="calendar"
      onToggle={(e) => {
        if (e.target === e.currentTarget && e.currentTarget.open) void request({ action: 'list' });
      }}
    >
      <summary>Publication calendar</summary>
      <Hold />
      <p>
        Plan privately across projects. Refresh to check due times and accounts saved in this
        session. Live provider access is checked separately. Automatic publishing and scheduling are
        disabled. Check Buffer separately for private drafts. Use the download pack for manual
        uploads or larger videos.
      </p>
      <fieldset disabled={busy}>
        <button onClick={() => request({ action: 'list' })}>Refresh calendar</button>
        {board && (
          <>
            <h3>Agenda · {board.items.length}/20</h3>
            {board.items.length === 0 && <p>No plans saved.</p>}
            {board.items.map((p) => (
              <article key={p.id}>
                <h4>
                  {p.payload.title} ·{' '}
                  {p.cancelled
                    ? 'Cancelled'
                    : Date.parse(p.due) <= Date.now()
                      ? 'Review due'
                      : 'Planned'}
                </h4>
                <p>
                  {p.payload.local.replace('T', ' ')} · {p.payload.zone}
                  <br />
                  {when(p.due)} · Revision {p.revision} {project?.id===p.project && project.revision!==p.revision && '· Project has changed'}
                </p>
                {p.payload.targets.map((t) => (
                  <p key={t.service}>
                    <strong>
                      {network(t.service)} · {t.name} · {labels[t.rule?.override ?? t.rule?.mode ?? 'draft']} (plan only)
                      {t.channel
                        ? t.linked
                          ? ' · saved connection'
                          : ' · reconnect to verify'
                        : ''}
                    </strong>
                    <br />
                    {t.text}
                  </p>
                ))}
                {p.cancelled ? (
                  <button
                    onClick={() => {
                      if (confirm('Forget this cancelled plan?'))
                        void request({ action: 'forget', id: p.id });
                    }}
                  >
                    Forget cancelled plan
                  </button>
                ) : (
                  <>
                    <button onClick={() => reminder(p)}>Download reminder</button>
                    {p.project === project?.id ? (
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              'Replace the selected descriptions in the editor? Review them and save the online project before transferring drafts.',
                            )
                          )
                            apply(
                              Object.fromEntries(
                                p.payload.targets.map((t) => [network(t.service), t.text]),
                              ),
                            );
                        }}
                      >
                        Use copy in editor
                      </button>
                    ) : (
                      <p>Open this project to reuse the copy.</p>
                    )}
                    <button
                      onClick={() => {
                        if (confirm('Cancel this private plan? No external schedules will change.'))
                          void request({ action: 'cancel', id: p.id });
                      }}
                    >
                      Cancel private plan
                    </button>
                  </>
                )}
              </article>
            ))}
            {!project ? (
              <p>Open or save an online project to add a plan.</p>
            ) : (
              <>
                <h3>Plan from saved project · {project.data.title || 'Add a title'}</h3>
                <p>
                  Current saved title and descriptions only. The plan holds a text snapshot. Media
                  remains separate. Select one destination per platform.
                </p>
                <label>
                  Local publication time
                  <input
                    type="datetime-local"
                    value={local}
                    onChange={(e) => {
                      agree(false);
                      select(-1);
                      date(e.target.value);
                    }}
                  />
                </label>
                <label>
                  Time zone
                  <select
                    value={zone}
                    onChange={(e) => {
                      agree(false);
                      select(-1);
                      setZone(e.target.value);
                    }}
                  >
                    {zones.map((z) => (
                      <option key={z}>{z}</option>
                    ))}
                  </select>
                </label>
                {options.length === 0 ? (
                  <p>Choose a valid time outside the daylight saving gap.</p>
                ) : (
                  options.length > 1 && (
                    <label>
                      Repeated time
                      <select
                        value={fold}
                        onChange={(e) => {
                          agree(false);
                          select(+e.target.value);
                        }}
                      >
                        <option value={-1}>Choose occurrence</option>
                        {options.map((x, i) => (
                          <option key={x} value={i}>
                            {when(new Date(x).toISOString())}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                )}
                {destinations.map((n) => {
                  const service = n.toLowerCase(),
                    row = chosen.find((t) => t.service === service);
                  const update = (patch: Partial<Target>) =>
                    edit(chosen.map((t) => (t === row ? { ...t, ...patch } : t)));
                  return (
                    <div key={n}>
                      <label>
                        <input
                          type="checkbox"
                          checked={!!row}
                          onChange={(e) =>
                            edit(
                              e.target.checked
                                ? [
                                    ...chosen,
                                    {
                                      service,
                                      channel: null,
                                      name: 'Manual',
                                      text: project.data.notes[n],
                                    },
                                  ]
                                : chosen.filter((t) => t !== row),
                            )
                          }
                        />
                        Plan {n}
                      </label>
                      {row && (
                        <>
                          <label>
                            {n} account
                            <select
                              value={row.channel || ''}
                              onChange={(e) => {
                                const c = board.choices.find(
                                  (c) => c.service === service && c.id === e.target.value,
                                );
                                update({ rule: undefined, channel: c?.id || null, name: c?.name || 'Manual' });
                              }}
                            >
                              <option value="">Manual export</option>
                              {board.choices
                                .filter((c) => c.service === service)
                                .map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name} · {c.id}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <Workflow name={n} rule={row.rule} set={rule=>update({rule})} video />
                          <label>
                            {n} plan text
                            <textarea
                              rows={3}
                              maxLength={600}
                              value={row.text}
                              onChange={(e) => update({ text: e.target.value })}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  );
                })}
                <h4>Review · {project.data.title}</h4>
                <p>
                  {utc ? when(new Date(utc).toISOString()) : 'Choose a time'} · {zone} · Next 366
                  days only
                </p>
                {chosen.map((t) => (
                  <p key={t.service}>
                    <strong>
                      {network(t.service)} · {t.name} · {labels[t.rule?.override ?? t.rule?.mode ?? 'draft']} (plan only) {t.channel}
                    </strong>
                    <br />
                    {t.text || 'Enter post text'}
                  </p>
                ))}
                <label>
                  <input
                    type="checkbox"
                    disabled={!valid}
                    checked={accepted}
                    onChange={(e) => agree(e.target.checked)}
                  />
                  I confirm this time, copy and destinations for a private plan only.
                </label>
                <button
                  className="primary"
                  disabled={!accepted || !valid}
                  onClick={() =>
                    request({
                      action: 'plan',
                      project: project.id,
                      revision: project.revision,
                      zone,
                      local,
                      utc,
                      targets: chosen,
                      ack: 'plan-only',
                    })
                  }
                >
                  Save private plan
                </button>
              </>
            )}
          </>
        )}
      </fieldset>
      <p aria-live="polite">{message}</p>
    </details>
  );
}
