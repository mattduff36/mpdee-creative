import { ArrowUpRight } from "lucide-react";

const missing = "Not reported";
const maxSnapshotAge = 24 * 60 * 60 * 1000;
const numbers = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
const pounds = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});
const london = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  dateStyle: "medium",
  timeStyle: "short",
});

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function records(value: unknown) {
  return (Array.isArray(value) ? value : []).flatMap((entry: unknown) => {
    const item = record(entry);
    return item ? [item] : [];
  });
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function numeric(value: unknown, min = 0, max = Infinity) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
    ? value
    : undefined;
}

function count(value: unknown, suffix = "", max = Infinity) {
  const amount = numeric(value, 0, max);
  return amount === undefined ? missing : numbers.format(amount) + suffix;
}

function money(value: unknown, signed = false) {
  const pence = numeric(value, signed ? -Infinity : 0);
  return pence === undefined ? missing : pounds.format(pence / 100);
}

function sourceUrl(value: unknown) {
  const raw = text(value);
  if (!raw || !/^https:\/\/[^/]/i.test(raw) || /[\s\\]/.test(raw)) return;
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" && !url.username && !url.password) return url;
  } catch {
    // Malformed URLs are shown as unavailable instead of linked.
  }
}

function Figures({ items }: { items: [label: string, value: string][] }) {
  return (
    <dl className="commerce-figures">
      {items.map(([label, value]) => (
        <div className="metric" key={label}>
          <dt>{label}</dt>
          <dd className={value === missing ? "commerce-missing" : undefined}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Candidate({ product }: { product: Record<string, unknown> }) {
  const name = text(product.name) ?? "Unnamed candidate";
  const url = sourceUrl(product.url);
  const briefs = records(product.briefs).slice(0, 4);
  const source = text(product.source);
  return (
    <article className="commerce-candidate">
      <div className="commerce-row">
        <h3>{name}</h3>
        <span className="commerce-badge">
          Research priority: {count(product.score, "/100", 100)}
        </span>
      </div>
      <p><b>Status:</b> {text(product.status) ?? missing}</p>
      {text(product.reason) && <p>{text(product.reason)}</p>}
      <p>
        <b>Source:</b> {source ?? missing}{" · "}
        {url ? (
          <a href={url.href} target="_blank" rel="noopener noreferrer">
            {url.hostname} <ArrowUpRight size={14} aria-hidden />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : "Source link unavailable"}
      </p>
      <Figures items={[
        ["Unit price", money(product.pricePence)],
        ["Commission rate", count(product.ratePct, "%")],
        ["Projected unit commission", money(product.commissionPence)],
      ]} />
      <h4>Creative briefs</h4>
      {briefs.length < 4 && <p>{briefs.length} of 4 creative briefs supplied.</p>}
      {briefs.map((brief, i) => (
        <details key={i}>
          <summary>{text(brief.title) ?? `Brief ${i + 1}`}</summary>
          <p><b>Status:</b> {text(brief.status) ?? missing}</p>
          <p><b>Hook:</b> {text(brief.hook) ?? missing}</p>
          <p><b>Demo:</b> {text(brief.demo) ?? missing}</p>
        </details>
      ))}
    </article>
  );
}

export default function Commerce({ snapshot }: { snapshot: unknown }) {
  const data = record(snapshot);
  if (!data) {
    return (
      <section aria-labelledby="commerce-empty">
        <h2 id="commerce-empty">Commerce snapshot unavailable</h2>
        <p>The latest Studio snapshot does not include usable UK commerce data. Readiness, trial progress and earnings are not reported.</p>
      </section>
    );
  }

  const asof = text(data.asof);
  const timestamp = asof ? Date.parse(asof) : NaN;
  const now = Date.now();
  const dated = Number.isFinite(timestamp) && timestamp <= now;
  const stale = dated && now - timestamp >= maxSnapshotAge;
  const metrics = record(data.metrics);
  const checks = records(data.checks);
  const products = records(data.products).sort(
    (a, b) => (numeric(b.score, 0, 100) ?? -1) - (numeric(a.score, 0, 100) ?? -1),
  );

  return (
    <div className="commerce">
      <section className="hero" aria-labelledby="commerce-summary">
        <div>
          <small>UK COMMERCE · READ-ONLY SNAPSHOT</small>
          <h2 id="commerce-summary">Commerce readiness</h2>
          <p><b>Reported status:</b> {text(data.status) ?? missing}</p>
          <p>
            Snapshot as of{" "}
            {dated ? <time dateTime={asof}>{london.format(timestamp)} UK time</time> : missing}
          </p>
          <p><b>Next action:</b> {text(data.next) ?? missing}</p>
        </div>
      </section>
      {(!dated || stale) && (
        <p className="notice">
          {stale
            ? "This commerce snapshot is at least 24 hours old. Confirm any changes before acting."
            : "Commerce snapshot freshness is unknown. Confirm the current position before acting."}
        </p>
      )}
      <section aria-labelledby="commerce-checks">
        <h2 id="commerce-checks">Readiness checks &amp; holds</h2>
        <p>Verification applies only to individual checks in this snapshot. It does not establish eligibility.</p>
        {checks.length === 0 ? <p>No readiness checks reported.</p> : (
          <ul className="commerce-checks">
            {checks.map((check, i) => (
              <li key={i}>
                <div className="commerce-row">
                  <h3>{text(check.name) ?? "Unnamed check"}</h3>
                  <span className={`commerce-badge${check.passed === false ? " commerce-hold" : ""}`}>
                    {check.passed === true ? "Verified" : check.passed === false ? "Hold · Not passed" : "Not verified"}
                  </span>
                </div>
                <p>{text(check.detail) ?? missing}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="commerce-grid">
        <section aria-labelledby="commerce-performance">
          <h2 id="commerce-performance">Performance &amp; trial progress</h2>
          <p>TikTok audience figures cover tracked posts. Clicks and orders cover only this trial.</p>
          <Figures items={[
            ["TikTok followers", count(metrics?.followers)],
            ["TikTok views · all posts", count(metrics?.views)],
            ["Clicks", count(metrics?.clicks)],
            ["Orders", count(metrics?.orders)],
            ["Trial posts published", count(metrics?.published)],
          ]} />
        </section>
        <section aria-labelledby="commerce-economics">
          <h2 id="commerce-economics">Settled economics</h2>
          <p>Reported in GBP. Candidate projections are separate from settled earnings.</p>
          <Figures items={[
            ["Settled commission", money(metrics?.settledPence, true)],
            ["Trial costs", money(metrics?.costPence, true)],
            ["Net", money(metrics?.netPence, true)],
          ]} />
        </section>
      </div>
      <section aria-labelledby="commerce-candidates">
        <h2 id="commerce-candidates">Research candidates</h2>
        <p>Priority reflects audience fit, demonstration potential, review counts and projected commission. Prices and rates are research estimates. No earnings are implied.</p>
        {products.length === 0 && <p>No research candidates reported.</p>}
        {products.map((product, i) => (
          <Candidate key={text(product.id) ?? `candidate-${i}`} product={product} />
        ))}
      </section>
    </div>
  );
}
