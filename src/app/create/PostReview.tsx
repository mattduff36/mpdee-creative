'use client';
import { HookStudy } from './HookStudy';
import { useRef, useState } from 'react';
import { experiment, metricNames, review } from './packReadings';

export function PostReview() {
  const [items, setItems] = useState<ReturnType<typeof review>>([]);
  const [notice, setNotice] = useState('');
  const sequence = useRef(0);
  async function read(files: File[]) {
    const turn = ++sequence.current;
    setItems([]);
    setNotice('');
    if (!files.length) return;
    if (
      files.length > 4 ||
      files.some((f) => f.size > 65536 || !f.name.toLowerCase().endsWith('.csv'))
    ) {
      setNotice('Choose up to four CSV files, each at most 64 KiB.');
      return;
    }
    try {
      const text = await Promise.all(files.map((f) => f.text()));
      if (turn !== sequence.current) return;
      const rows = review(text, Date.now());
      setItems(rows);
      setNotice(rows.length + ' manual checkpoints. Duplicate readings count once.');
    } catch (error) {
      if (turn === sequence.current)
        setNotice(
          error instanceof Error && !(error instanceof DOMException)
            ? error.message
            : 'Unable to read the sheet. Try a local copy.',
        );
    }
  }
  const groups = [...new Set(items.map((row) => row.channel + ' · ' + row.hours + 'h'))].sort();
  return (
    <>
      <details style={{ overflowWrap: 'anywhere' }}>
        <summary style={{ cursor: 'pointer', paddingBlock: 14 }}>
          Already posted? Compare your results
        </summary>
        <p>
          Open <strong>Post checks.csv</strong> from your download. On each row you use, enter the
          post ID, its clean link and the time it went live. Use UTC, for example 2026-12-20 14:30.
          Keep long IDs as text.
        </p>
        <p>
          At 24, 48 and 72 hours, enter the observation time and cumulative figures. Leave unknowns
          blank. Use 0 only when shown. Enter 65 for 65% completion. Save as comma-separated CSV.
        </p>
        <label>
          Read post checks on this device
          <input
            type="file"
            accept=".csv"
            multiple
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              void read(files);
            }}
          />
        </label>
        <p>
          Up to four sheets. Files and links stay in this tab. No links are opened. Reopen your
          sheets to refresh the times.
        </p>
        <p role="status">{notice}</p>
        {!!items.length && (
          <button type="button" onClick={() => void read([])}>
            Clear results
          </button>
        )}
        {groups.map((group) => {
          const matches = items.filter((r) => r.channel + ' · ' + r.hours + 'h' === group);
          return (
            <section key={group}>
              <h3>{group}</h3>
              {matches.map((row) => (
                <details key={row.id} open>
                  <summary style={{ paddingBlock: 12 }}>
                    Version {row.revision.slice(0, 10)} · Post {row.id} · {row.state}
                  </summary>
                  <p>
                    Target {row.due.slice(0, 19).replace('T', ' ')} UTC
                    {row.observed !== null
                      ? ' · Read ' +
                        new Date(row.observed).toISOString().slice(0, 19).replace('T', ' ') +
                        ' UTC'
                      : ''}
                  </p>
                  <ul>
                    {metricNames.map((name, i) => (
                      <li key={name}>
                        {name} · {row.values[i] ?? 'Unknown'}
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
              <p>
                <strong>Next check</strong> · {experiment(matches)}
              </p>
            </section>
          );
        })}
        {!!items.length && (
          <p>
            Only manual readings within 15 minutes of the target and recorded in the last 30 days
            inform suggestions. Confirm these posts are on the same account. Views across platforms
            can count the same person more than once.
          </p>
        )}
      </details>
      <HookStudy rows={items} />
    </>
  );
}
