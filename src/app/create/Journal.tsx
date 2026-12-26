'use client';
import { CheckpointGuide } from './CheckpointGuide';
import { useState } from 'react';
import { destinations, type Network, download } from './local';
import { counters, distributionFloor, performanceFor, recentDays } from './journalPerformance';
const money = {
  settled: 'Settled receipts',
  refunds: 'Refunds and reversals',
  costs: 'Costs including fees',
};
type Field = keyof typeof counters | keyof typeof money;
export type Entry = {
  network: Network;
  status: 'Planned' | 'Drafted' | 'Published';
  date: string;
  url: string;
  observed: string;
  currency: string;
  reference: string;
  confirmed: boolean;
  paidOn: string;
} & Record<Field, number | null>;
const blank = (network: Network): Entry => ({
  network,
  status: 'Planned',
  date: new Date().toISOString().slice(0, 10),
  url: '',
  observed: '',
  currency: 'GBP',
  reference: '',
  confirmed: false,
  paidOn: '',
  views: null,
  reach: null,
  engagement: null,
  clicks: null,
  settled: null,
  refunds: null,
  costs: null,
});
const fmt = (value: number, currency: string) => currency + ' ' + (value / 100).toFixed(2);
function figures(row: Entry) {
  if (!row.confirmed || row.settled === null || row.refunds === null || row.costs === null)
    return null;
  const net = row.settled - row.refunds - row.costs;
  const preview = (rate: number) => fmt(Math.round((Math.max(0, net) * rate) / 100), row.currency);
  return (
    <p>
      Recorded net {fmt(net, row.currency)} · Illustrative only · 15% {preview(15)} · 20%{' '}
      {preview(20)}
    </p>
  );
}
const example: Record<Network, string> = {
  Instagram: 'instagram.com/reel/…',
  Facebook: 'facebook.com/reel/…',
  YouTube: 'youtube.com/shorts/…',
  TikTok: 'tiktok.com/@name/video/…',
};

const evidenceSteps = {
  'no-data': 'No dated metrics. Record native reach or views for a published post.',
  old: 'Only older observations. Record fresh figures on new posts at the same post age.',
  'no-distribution': 'No recent reach or views recorded. Add one before interpreting results.',
  'zero-distribution': 'Recorded reach or views are zero. Recheck native distribution before testing.',
  insufficient:
    'Not enough comparable distribution yet. Use the same reach or views metric and post age on more posts. If counts are still low, choose a later checkpoint for new posts.',
  ready: '',
};

function benchmark(value: number) {
  return value > 0 && value < 0.01
    ? '<0.01'
    : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function PerformanceLearning({ rows, network }: { rows: Entry[]; network: Network }) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section>
      <h4>Next performance experiment</h4>
      <p>
        Manual cumulative figures from this project only; not verified by platforms. Post age uses
        UTC dates, not exact hours. Tests need two posts at the same age with at least{' '}
        {distributionFloor} reach or views each, using observations from the last {recentDays} days.
        This is a practical minimum, not proof of an effect.
      </p>
      {destinations.map((destination) => {
        const result = performanceFor(rows, destination, today);
        if (!result.published && destination !== network) return null;
        const { baseline } = result;
        const outcome = baseline && counters[baseline.metric].toLowerCase();
        const distributionOnly = baseline && baseline.metric === baseline.distribution;
        const per = distributionOnly
          ? 'per post'
          : baseline?.distribution === 'reach'
            ? 'per 100 reached'
            : 'per 100 views';
        return (
          <div key={destination}>
            <h5>{destination}</h5>
            {result.latest && (
              <p>
                Latest observation: {result.latest} UTC.{' '}
                {result.coverage
                  .map(({ metric, recorded, zeros }) =>
                    recorded
                      ? `${counters[metric]}: ${recorded} recorded (${zeros} zero)`
                      : `${counters[metric]}: no data`,
                  )
                  .join(' · ')}
              </p>
            )}
            {result.duplicates > 0 && <p>Repeated post rows excluded: {result.duplicates}.</p>}
            {baseline ? (
              <p>
                Baseline at {baseline.age === 0 ? 'publication day' : `day ${baseline.age}`}:{' '}
                {baseline.total} {outcome}
                {!distributionOnly && ` against ${baseline.exposures} ${baseline.distribution}`}{' '}
                across {baseline.posts} posts (
                {benchmark(
                  distributionOnly
                    ? baseline.total / baseline.posts
                    : (100 * baseline.total) / baseline.exposures,
                )}{' '}
                {outcome} {per}).{' '}
                <strong>
                  Test{' '}
                  {baseline.metric === 'clicks'
                    ? 'the wording of the link prompt'
                    : baseline.metric === 'engagement'
                      ? 'the wording of the closing question'
                      : 'the opening line'}{' '}
                  only.
                </strong>{' '}
                Keep topic, format and posting conditions comparable. Record {outcome} {per} for
                both versions at the same post age.
              </p>
            ) : (
              <p>{evidenceSteps[result.state]}</p>
            )}
          </div>
        );
      })}
    </section>
  );
}

export default function Journal({
  rows,
  title,
  network,
  save,
}: {
  rows: Entry[];
  title: string;
  network: Network;
  save: (next: Entry[]) => Promise<boolean | undefined>;
}) {
  const [edit, choose] = useState<number | null>(null),
    [undo, remember] = useState<Entry[] | null>(null),
    [note, say] = useState('');
  const [item, set] = useState(blank(network));
  const published = item.status === 'Published';
  function start(i: number) {
    choose(i);
    set(rows[i] || blank(network));
    say('');
  }
  async function commit(next: Entry[], back = false) {
    if (await save(next)) {
      remember(back ? null : rows);
      choose(null);
      set(blank(network));
      say(back ? 'Previous journal restored.' : 'Journal saved.');
    } else say('Could not confirm the change. Check the account message above before retrying.');
  }
  function number(k: Field, label: string, cash: boolean) {
    const n = item[k];
    return (
      <label key={k}>
        {label}
        <input
          name={k}
          type="text"
          inputMode={cash ? 'decimal' : 'numeric'}
          maxLength={cash ? 12 : 11}
          defaultValue={n === null ? '' : cash ? (n / 100).toFixed(2) : String(n)}
        />
      </label>
    );
  }
  return (
    <details className="journal">
      <summary>Publication journal · {rows.length}/8</summary>
      <h3>{title || 'Untitled'}</h3>
      <p>
        Private, manual records. Plans do not schedule posts. Published means you checked the native
        post. Buffer draft receipts are separate. No provider metrics or payments are connected.
      </p>
      <p>
        {rows.filter((r) => r.status === 'Published').length} confirmed by you ·{' '}
        {rows.filter((r) => r.status === 'Planned').length} planned ·{' '}
        {rows.filter((r) => r.status === 'Drafted').length} drafted
      </p>
      <PerformanceLearning rows={rows} network={network} />
      {rows.map((r, i) => (
        <article key={i}>
          <h4>
            {r.network} · {r.status} · {r.date}
          </h4>
          {r.url && <p>{r.url}</p>}
          {r.status === 'Published' && (
            <p>
              Manual {r.observed || '· no observation'} ·{' '}
              {Object.entries(counters)
                .map(([k, l]) => l + ' ' + (r[k as Field] ?? '—'))
                .join(' · ')}
            </p>
          )}
          {r.status === 'Published' && <CheckpointGuide key={r.url + r.date} row={r} />}
          {r.confirmed ? (
            <>
              <p>
                Reconciled by you · {r.reference} · {r.paidOn}
              </p>
              {Object.entries(money).map(([k, l]) => (
                <div key={k}>
                  {l} {fmt(r[k as Field]!, r.currency)}
                </div>
              ))}
              {figures(r)}
            </>
          ) : (
            <p>
              No settled amount recorded. Costs {r.costs === null ? '—' : fmt(r.costs, r.currency)}
            </p>
          )}
          <button disabled={edit !== null} onClick={() => start(i)}>
            Edit entry {i + 1}
          </button>
          <button
            disabled={edit !== null}
            onClick={() => {
              if (window.confirm('Delete this journal entry?'))
                void commit(rows.filter((_, j) => j !== i));
            }}
          >
            Delete entry {i + 1}
          </button>
        </article>
      ))}
      {edit === null ? (
        <>
          <button disabled={rows.length >= 8} onClick={() => start(rows.length)}>
            Add publication
          </button>
          {undo && (
            <button onClick={() => void commit(undo, true)}>Undo last journal change</button>
          )}
          <button
            disabled={!rows.length}
            onClick={() =>
              download(
                new Blob(
                  [JSON.stringify({ title, source: 'creator-entered', entries: rows }, null, 2)],
                  { type: 'application/json' },
                ),
                'publication-journal.json',
              )
            }
          >
            Export journal
          </button>
        </>
      ) : (
        <form
          key={edit}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget),
              r = { ...item };
            for (const field of Object.keys({ ...money, ...counters }) as Field[]) {
              const v = String(data.get(field) ?? '').trim(),
                cash = field in money;
              if (v && !(cash ? /^\d{1,9}(?:\.\d{1,2})?$/ : /^\d{1,11}$/).test(v)) {
                say(
                  'Enter positive amounts or zero, up to two decimals for money. Leave unknowns blank.',
                );
                return;
              }
              r[field] = v ? Math.round(Number(v) * (cash ? 100 : 1)) : null;
            }
            if (
              published &&
              Object.keys(counters).some((k) => r[k as Field] !== null) &&
              !r.observed
            ) {
              say('Add the observation date for these figures.');
              return;
            }
            if (
              published &&
              [r.settled, r.refunds, r.paidOn, r.reference.trim(), r.confirmed].some(
                (v) => v !== null && v !== '' && v !== false,
              ) &&
              (!r.paidOn ||
                !r.reference.trim() ||
                !r.confirmed ||
                r.settled === null ||
                r.costs === null ||
                r.refunds === null)
            ) {
              say(
                'Complete the reconciliation, including zero costs or refunds where known, or clear the receipt fields.',
              );
              return;
            }
            if (!published)
              Object.assign(r, {
                url: '',
                observed: '',
                paidOn: '',
                reference: '',
                confirmed: false,
              });
            const next = rows.slice();
            next[edit] = r;
            void commit(next);
          }}
        >
          <label>
            Platform
            <select
              value={item.network}
              onChange={(e) => set({ ...item, network: e.target.value as Network })}
            >
              {destinations.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Publication status
            <select
              value={item.status}
              onChange={(e) => set({ ...item, status: e.target.value as Entry['status'] })}
            >
              <option>Planned</option>
              <option>Drafted</option>
              <option value="Published">Published · I checked it</option>
            </select>
          </label>
          <label>
            Post date (UTC)
            <input
              type="date"
              required
              value={item.date}
              onChange={(e) => set({ ...item, date: e.target.value })}
            />
          </label>
          {!published && (
            <p>
              Saving as planned or drafted clears any previous publication details, metrics and
              receipt. Costs remain.
            </p>
          )}
          {published && (
            <>
              <label>
                Public post URL
                <input
                  type="url"
                  required
                  maxLength={320}
                  placeholder={'https://www.' + example[item.network]}
                  value={item.url}
                  onChange={(e) => set({ ...item, url: e.target.value.trim() })}
                />
              </label>
              <p>
                Use the full native post address without tracking parameters. We never fetch this
                link.
              </p>
              <label>
                Observed on (UTC)
                <input
                  type="date"
                  value={item.observed}
                  onChange={(e) => set({ ...item, observed: e.target.value })}
                />
              </label>
              <p>
                Enter cumulative counts manually. Leave unknowns blank. A dash means unavailable.
              </p>
              <div className="pair">
                {Object.entries(counters).map(([k, l]) => number(k as Field, l, false))}
              </div>
            </>
          )}
          <label>
            Reconciliation currency
            <select
              value={item.currency}
              onChange={(e) => set({ ...item, currency: e.target.value })}
            >
              {['GBP', 'EUR', 'USD'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <p>One currency per entry. No conversion. Use a decimal point.</p>
          {number('costs', money.costs, true)}
          {published && (
            <>
              <h4>Optional settled receipt</h4>
              <p>
                Record the cumulative amount attributable to this post only. Update the same entry
                for corrections. Exclude estimated earnings and avoid counting fees twice.
              </p>
              {number('settled', money.settled, true)}
              {number('refunds', money.refunds, true)}
              <label>
                Settlement date (UTC)
                <input
                  type="date"
                  value={item.paidOn}
                  onChange={(e) => set({ ...item, paidOn: e.target.value })}
                />
              </label>
              <label>
                Evidence reference
                <input
                  maxLength={64}
                  value={item.reference}
                  onChange={(e) => set({ ...item, reference: e.target.value })}
                />
              </label>
              <p>
                Use a unique statement line code with letters, numbers, spaces, dots, hyphens or
                underscores. Keep evidence offline. No names or bank details.
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={item.confirmed}
                  onChange={(e) => set({ ...item, confirmed: e.target.checked })}
                />
                I checked the settlement and its attribution to this post.
              </label>
            </>
          )}
          <button className="primary" type="submit">
            Save entry
          </button>
          <button
            type="button"
            onClick={() => {
              choose(null);
              say('');
            }}
          >
            Discard edit
          </button>
        </form>
      )}
      <p role="status">{note}</p>
      <p>
        Illustrations apply to positive settled receipts less refunds and costs per post, rounded to
        the nearest penny or cent. No rate has been agreed. No money is charged or deducted. Undo is
        available until you leave the journal project.
      </p>
    </details>
  );
}
