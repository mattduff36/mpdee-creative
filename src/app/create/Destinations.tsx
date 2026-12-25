'use client';
import { useEffect, useState, useRef } from 'react';
import { Project, Network, inspectFile } from './local';
const services: Record<string, Network> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
};
type LinkInfo = {
  connected: boolean;
  expires: string;
  channels: { id: string; service: string; name: string }[];
  history: { channel: string; receipt: string; result: string; created: string }[];
};
type Saved = { id: string; revision: number; data: Omit<Project, 'id' | 'history'> };
export default function Destinations({
  actor,
  project,
  draft,
}: {
  actor: string;
  project?: Saved;
  draft: Project;
}) {
  const [info, update] = useState<LinkInfo | null>(null),
    [selected, pick] = useState<string[]>([]),
    [busy, work] = useState(false),
    [message, say] = useState(''),
    [url, setUrl] = useState(''),
    [file, select] = useState<File | null>(null),
    [ok, agree] = useState(false),
    [ai, flag] = useState(false),
    [preview, show] = useState('');
  const running = useRef(false);
  const channels = info?.channels?.filter((c) => selected.includes(c.id)) || [];
  const same =
    project &&
    Object.entries(project.data).every(([k, v]) => {
      const source = draft[k as keyof Project];
      if (k === 'notes')
        return Object.entries(project.data.notes).every(
          ([key, value]) => value === draft.notes[key as Network],
        );
      return JSON.stringify(source) === JSON.stringify(v);
    });
  useEffect(() => {
    agree(false);
  }, [draft, project, selected, file, ai]);
  useEffect(() => {
    if (!file) {
      show('');
      return;
    }
    const blob = URL.createObjectURL(file);
    show(blob);
    return () => URL.revokeObjectURL(blob);
  }, [file]);
  const valid = !!(
    project &&
    same &&
    channels.length &&
    channels.every((c) => project.data.notes[services[c.service]]?.trim()) &&
    project.data.title.trim() &&
    file &&
    ok
  );
  async function run(op: string) {
    if (running.current) return;
    work(true);
    running.current = true;
    say('Checking Buffer…');
    try {
      const headers: Record<string, string> = { 'x-action': op, 'x-creator': actor };
      let body: File | undefined;
      if (op === 'draft') {
        if (!project || !file || !valid) throw Error();
        const digest = Array.from(
          new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())),
        )
          .map((n) => n.toString(16).padStart(2, '0'))
          .join('');
        headers['content-type'] = 'video/mp4';
        headers['x-plan'] = JSON.stringify({
          project: project.id,
          revision: project.revision,
          targets: selected,
          digest,
          ai,
          ack: 'draft-only',
        });
        body = file;
      }
      const res = await fetch('/api/creator/buffer', {
        method: 'POST',
        headers,
        body,
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(55000),
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) update(null);
        if (res.status === 409) {
          say(
            'Already attempted, changed project or changed destination. Check Buffer before taking further action.',
          );
          return;
        }
        if (res.status === 429) {
          say('Beta limit reached. Check your drafts in Buffer.');
          return;
        }
        throw Error();
      }
      const data = await res.json();
      if (op === 'connect') {
        if (new URL(data.url).origin !== 'https://auth.buffer.com') throw Error();
        setUrl(data.url);
        say('Approve in the new tab, then return here and refresh destinations.');
        return;
      }
      if (op === 'draft') {
        say(
          data.accepted.length +
            ' of ' +
            data.total +
            ' drafts confirmed. Refresh to see receipts. Check Buffer before trying again.',
        );
        select(null);
        pick([]);
        agree(false);
        return;
      }
      update(data);
      pick([]);
      setUrl('');
      agree(false);
      say(
        data.connected
          ? 'Choose your destinations.'
          : op === 'disconnect'
            ? 'Connection removed. Revoke the app in Buffer settings to end its grant.'
            : 'No active connection on this session.',
      );
    } catch {
      say(
        'Could not confirm the request. Check Buffer before trying again. Your download is unaffected.',
      );
    } finally {
      running.current = false;
      work(false);
    }
  }
  return (
    <details
      className="channelDesk"
      onToggle={(e) => {
        if (e.currentTarget.open) void run('status');
      }}
    >
      <summary>Send private drafts to Buffer</summary>
      <p>
        Connect your own Buffer account with one organisation. We ask for access to account, post
        and media data. Access is encrypted, tied to this sign-in and expires within an hour. No
        background posting. Never connect the MPDEE owner account.
      </p>
      <fieldset disabled={busy}>
        <button onClick={() => run('status')}>Refresh destinations</button>
        {!info?.connected && !url && (
          <button onClick={() => run('connect')}>Prepare Buffer connection</button>
        )}
        {url && (
          <p>
            <a href={url} target="_blank" rel="noreferrer">
              Continue to Buffer in a new tab
            </a>
          </p>
        )}
        {info?.connected && (
          <>
            <button onClick={() => run('disconnect')}>Disconnect Buffer</button>
            <p>
              Connected until {new Date(info.expires).toLocaleTimeString('en-GB')}. Only active
              channels are shown.
            </p>
            {!project || !same ? (
              <p>Save the current edit online before preparing drafts.</p>
            ) : (
              <>
                <h3>{project.data.title || 'Enter a title below'}</h3>
                {info.channels.map((c) => (
                  <label key={c.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(c.id)}
                      onChange={(e) =>
                        pick(
                          e.target.checked
                            ? [...selected, c.id]
                            : selected.filter((x) => x !== c.id),
                        )
                      }
                    />
                    {services[c.service]} · {c.name}
                    {selected.includes(c.id) && (
                      <p>
                        {project.data.notes[services[c.service]] ||
                          'Add this destination’s description in the editor, then update the online project.'}
                      </p>
                    )}
                  </label>
                ))}
                <p>
                  Choose your exported MP4, up to 3.5 MiB and 60 seconds. The file goes through our
                  server to your Buffer media library only after confirmation. Up to three batches a
                  day, four destinations per batch. Check your plan limits.
                </p>
                <input
                  aria-label="MP4 for Buffer"
                  type="file"
                  accept="video/mp4"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    select(null);
                    if (!f) return;
                    try {
                      await inspectFile(f);
                      if (f.type !== 'video/mp4' || f.size > 3670016) throw Error();
                      select(f);
                      say('Review the clip and destinations.');
                    } catch {
                      say('Choose an MP4 up to 3.5 MiB.');
                    }
                  }}
                />
                {preview && (
                  <video
                    style={{ maxWidth: '100%', maxHeight: 320 }}
                    src={preview}
                    controls
                    playsInline
                    onError={() => {
                      select(null);
                      say('Video could not be decoded.');
                    }}
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (
                        !Number.isFinite(v.duration) ||
                        v.duration > 61 ||
                        v.duration < 0.9 ||
                        !v.videoWidth ||
                        v.videoWidth * v.videoHeight > 2073600
                      ) {
                        select(null);
                        say('Invalid duration or resolution.');
                      }
                    }}
                  />
                )}
                <label>
                  <input type="checkbox" checked={ai} onChange={(e) => flag(e.target.checked)} />
                  Mark AI-generated material for TikTok
                </label>
                <label>
                  <input type="checkbox" checked={ok} onChange={(e) => agree(e.target.checked)} />I
                  own the rights and approve sharing this clip and copy with the selected Buffer
                  destinations as drafts.
                </label>
                <button
                  className="primary"
                  disabled={!valid || selected.length > 4}
                  onClick={() => run('draft')}
                >
                  Send {selected.length} private drafts
                </button>
              </>
            )}
            {info.history.map((h, i) => (
              <p key={i}>
                {info.channels.find((c) => c.id === h.channel)?.name || 'Previous channel'} ·{' '}
                {h.result} · {h.receipt || new Date(h.created).toLocaleString('en-GB')}
              </p>
            ))}
          </>
        )}
      </fieldset>
      <p aria-live="polite">{message}</p>
      <p>
        Review disclosures, privacy and audience settings inside Buffer before publication. Removing
        a connection or deleting a Studio account does not remove files or drafts already sent to
        Buffer.
      </p>
    </details>
  );
}
