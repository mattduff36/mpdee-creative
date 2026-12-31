'use client';
import { useRef, useState, useEffect } from 'react';
import { download } from './local';
import { backupFits, type Take } from './device';
export default function Library({
  take,
  restore,
  actor,
  rights,
  disabled,
  working,
}: {
  take: Take;
  restore: (take: Take) => Promise<void>;
  actor: string;
  rights: boolean;
  disabled: boolean;
  working: (v: boolean) => void;
}) {
  const [msg, say] = useState(''),
    [busy, work] = useState(false);
  const seen = useRef(''),
    current = useRef(0);
  const fits = backupFits(take);
  const id = actor && take.draft.id.startsWith('cloud:') ? take.draft.id.slice(6) : '';
  useEffect(
    () => () => {
      current.current++;
      seen.current = '';
    },
    [actor],
  );
  async function run(op: string, file?: File) {
    if (busy || disabled) return;
    const job = ++current.current;
    const check = () => {
      if (job !== current.current) throw Error('Workspace changed.');
    };
    work(true);
    working(true);
    say('Checking device files…');
    try {
      const { pack, unpack, access, erase } = await import('./device');
      check();
      if (op === 'clear' || op === 'all') {
        if (
          !confirm(
            op === 'all'
              ? 'Remove every saved device copy, including project preferences, for your account in this browser?'
              : 'Remove this project copy and its preferences from this browser?',
          )
        ) {
          say('Kept device copies.');
          return;
        }
        await erase(actor, op === 'all' ? '' : id);
        say('Device storage cleared. Open edits, online text and downloaded files are unchanged.');
        return;
      }
      if (op === 'import' || op === 'restore') {
        if (file && !/\.mpdee$/i.test(file.name))
          throw Error('Choose a Studio .mpdee file, not a social ZIP.');
        const next = file ? await unpack(file) : await (await access(actor, id)).load();
        check();
        if (file && seen.current === next.digest)
          throw Error('This archive has already been opened. No copy added.');
        if (
          !confirm('Replace the current unsaved edit with this snapshot? Online text is unchanged.')
        ) {
          say('Current edit kept.');
          return;
        }
        if (!file) next.draft.id = take.draft.id;
        await restore(next);
        if (file) seen.current = next.digest;
        say(
          file
            ? 'Opened as an unsaved draft. Review it before saving.'
            : 'Device snapshot opened. Check your scenes and trim before updating online.',
        );
        return;
      }
      const blob = await pack(take);
      await unpack(blob);
      check();
      if (op === 'archive') {
        download(blob, 'studio-project.mpdee');
        say('Editable archive requested. Keep this unencrypted file private.');
        return;
      }
      const store = await access(actor, id);
      check();
      let result = await store.save(blob, false);
      check();
      if (result === 'exists') {
        if (!confirm('Replace this project’s previous encrypted device snapshot?')) {
          say('Previous copy kept.');
          return;
        }
        result = await store.save(blob, true);
      }
      if (result === 'full')
        throw Error(
          'This browser already holds five copies. Remove an unused copy or use an archive.',
        );
      say(
        'Encrypted snapshot saved on this device. Open the same online project here to restore it.',
      );
    } catch (e) {
      say(
        e instanceof Error && e.name === 'Error'
          ? e.message
          : 'Check file integrity, browser storage and free space. Your online project is unchanged. Keep an editable archive.',
      );
    } finally {
      work(false);
      working(false);
    }
  }
  return (
    <details className="library">
      <summary>Device media and editable archives{!fits && ' · Backup too large'}</summary>
      {!fits && <p role="status">This edit exceeds the 16 MiB backup or project detail limit. Keep the originals. You can still edit and export. Trimming does not shrink the original file.</p>}
      <p>
        Your video or still image, optional recording and edit settings stay in this browser. Use
        one encrypted snapshot per online project, up to five per browser and 16 MiB each. Saving is
        manual. Private mode, eviction or clearing site data can remove copies.
      </p>
      <p>
        {take.assets.video
          ? 'Video attached'
          : take.assets.image
            ? 'Image attached'
            : 'No visual file attached'}
        {take.assets.voice ? ' · WAV attached' : ''}
      </p>
      <fieldset disabled={disabled || busy}>
        {!rights && <p>Confirm media rights under Source before saving or opening files.</p>}
        {id ? (
          <>
            <button disabled={!rights || !fits} onClick={() => run('save')}>
              Save encrypted device copy
            </button>
            <button disabled={!rights} onClick={() => run('restore')}>
              Restore device copy
            </button>
            <button onClick={() => run('clear')}>Clear project copy</button>
          </>
        ) : (
          <p>Sign in and open a saved online project for encrypted device storage.</p>
        )}
        {actor && <button onClick={() => run('all')}>Clear all my device copies</button>}
        <p>
          A .mpdee archive is an unencrypted, editable backup with the media attached here. For combined shots it contains the finished clip only. Keep both originals and your order file. It excludes
          account details and journals. Keep it private. The social ZIP is for posting only.
        </p>
        <button disabled={!rights || !fits} onClick={() => run('archive')}>
          Download editable archive
        </button>
        <label>
          Open editable archive
          <input
            type="file"
            accept=".mpdee"
            disabled={!rights}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void run('import', f);
            }}
          />
        </label>
      </fieldset>
      <p aria-live="polite">{msg}</p>
    </details>
  );
}
