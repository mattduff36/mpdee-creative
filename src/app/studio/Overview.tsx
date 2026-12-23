/* eslint-disable @next/next/no-img-element */
import {
  ChartColumn,
  Trophy,
  Plus,
  Lightbulb,
  ChevronRight,
} from "lucide-react";
import type { Video, Snapshot, Settings } from "./Studio";

const fmt = (x?: number | null, suffix = "") =>
  x == null
    ? "—"
    : x.toLocaleString("en-GB", { maximumFractionDigits: 1 }) + suffix;
const gbp = (x?: number) =>
  x == null
    ? "—"
    : x.toLocaleString("en-GB", { style: "currency", currency: "GBP" });
const signed = (x?: number) => (x == null ? "—" : (x > 0 ? "+" : "") + fmt(x));
// eslint-disable-next-line no-unused-vars -- callback parameter in a type
function sum(v: Video[], read: (x: Video) => number | null | undefined) {
  const values = v.map(read);
  return values.length && values.every((x) => x != null)
    ? values.reduce<number>((a, b) => a + Number(b), 0)
    : undefined;
}
function weighted(
  v: Video[],
  key: "ctr" | "averageViewPercentage",
  weight: "impressions" | "views",
) {
  const rows = v.filter((x) => x[key] != null && Number(x[weight]) > 0);
  const n = sum(rows, (x) => x[weight]);
  return n
    ? rows.reduce((a, x) => a + Number(x[key]) * Number(x[weight]), 0) / n
    : undefined;
}
export function performanceOf(s: Snapshot) {
  const videos = s.videos.filter((v) => v.visibility === "public");
  const views = sum(videos, (v) => v.publicViews),
    avg = views == null ? undefined : views / videos.length;
  const ranked = videos
    .filter((v) => v.publicViews != null)
    .sort((a, b) => Number(b.publicViews) - Number(a.publicViews));
  const best = ranked[0]?.publicViews || 0;
  const leaders = ranked.filter((v) => best > 0 && v.publicViews === best);
  const day = s.extra?.day,
    week = s.extra?.week;
  const today = sum(videos, (x) => day?.[x.video]),
    growth = sum(videos, (x) => week?.[x.video]);
  const fastest =
    today == null ? 0 : Math.max(0, ...videos.map((x) => day?.[x.video] ?? 0));
  const rising = videos.filter(
    (v) => fastest > 0 && day?.[v.video] === fastest,
  );
  const watched = weighted(videos, "averageViewPercentage", "views");
  const ctr = weighted(videos, "ctr", "impressions");
  const above =
    avg == null
      ? undefined
      : ranked.filter((x) => Number(x.publicViews) > avg).length;
  return {
    views,
    avg,
    ranked,
    best,
    leaders,
    videos,
    today,
    growth,
    fastest,
    rising,
    watched,
    ctr,
    above,
  };
}
export default function Overview({
  snapshot: s,
  settings: cfg,
  navigate,
  when,
}: {
  snapshot: Snapshot;
  settings: Settings;
  // eslint-disable-next-line no-unused-vars -- callback parameters in a type
  navigate: (page: number, id?: string) => void;
  // eslint-disable-next-line no-unused-vars -- callback parameter in a type
  when: (date?: string) => string;
}) {
  const {
    views,
    avg,
    ranked,
    best,
    leaders,
    videos,
    today,
    growth,
    fastest,
    rising,
    watched,
    ctr,
    above,
  } = performanceOf(s);
  const top = ranked.slice(0, 3),
    share = sum(top, (x) => x.publicViews);
  const hours = sum(videos, (x) => x.estimatedMinutesWatched);
  const cash =
    cfg.costGBP != null && cfg.revenueGBP != null
      ? cfg.revenueGBP - cfg.costGBP
      : undefined;
  const baseline = views != null && growth != null ? views - growth : 0;
  const weakest = ranked.at(-1);
  const eps = (list: Video[]) =>
    list
      .slice(0, 3)
      .map((v) => v.number)
      .join(", ") +
    (list.length > 3 ? " + " + (list.length - 3) + " more" : "");
  const metric = (label: string, value: string) => (
    <div key={label}>
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
  const open = (x: Video) => navigate(1, x.video);
  return (
    <div className="ov">
      <section className="hero summary">
        <div className="stripe">
          <span>@MPDEEStudio · YouTube</span>
          <span>All time</span>
        </div>
        <div className="numbers">
          {metric("Total views", fmt(views))}
          {metric("Avg per video", fmt(avg))}
          {metric("Published", fmt(videos.length))}
        </div>
      </section>
      <div className="ovgrid">
        <section>
          <div className="stripe">
            <h2>
              <ChartColumn size={18} />
              Views by episode
            </h2>
            <button onClick={() => navigate(3)}>
              Analytics <ChevronRight size={14} />
            </button>
          </div>
          {videos.length ? (
            <>
              <div className="episode-bars">
                {videos.map((x) => (
                  <button
                    key={x.video}
                    onClick={() => open(x)}
                    title={x.title}
                    aria-label={
                      "Episode " +
                      x.number +
                      " · " +
                      (x.publicViews ?? "Unknown") +
                      " views"
                    }
                  >
                    <strong>
                      {x.publicViews != null && x.publicViews >= 1000
                        ? x.publicViews.toLocaleString("en-GB", {
                            notation: "compact",
                            maximumFractionDigits: 0,
                          })
                        : fmt(x.publicViews)}
                    </strong>
                    <i
                      className={
                        leaders.includes(x)
                          ? "peak"
                          : Number(x.publicViews) > (avg ?? Infinity)
                            ? "high"
                            : ""
                      }
                      style={{
                        height:
                          (best ? (Number(x.publicViews) * 66) / best : 0) +
                          "%",
                      }}
                    />
                    <small>{x.number}</small>
                  </button>
                ))}
              </div>
              <div className="stripe foot">
                <small>
                  {above == null
                    ? "Waiting for view counts"
                    : above + " above average"}
                </small>
                <small>
                  {ranked.filter((x) => Number(x.publicViews) > 0).length} of{" "}
                  {videos.length} with views
                </small>
              </div>
            </>
          ) : (
            <p>No public videos yet.</p>
          )}
        </section>
        <section>
          <div className="stripe">
            <h2>
              <Trophy size={18} />
              Top videos
            </h2>
            <button onClick={() => navigate(1)}>
              All videos <ChevronRight size={14} />
            </button>
          </div>
          {top.map((x) => (
            <button className="winner" key={x.video} onClick={() => open(x)}>
              {x.thumbs?.[0] ? (
                <img alt="" src={x.thumbs[0]} />
              ) : (
                <span>EP {x.number}</span>
              )}
              <span>
                <span className="clip">{x.title}</span>
                <span className="rail">
                  <i
                    style={{
                      width:
                        (best ? (Number(x.publicViews) * 100) / best : 0) + "%",
                    }}
                  />
                </span>
              </span>
              <strong>{fmt(x.publicViews)}</strong>
            </button>
          ))}
          <small>
            {views && share != null
              ? "Top " +
                top.length +
                " · " +
                share +
                " of " +
                views +
                " views (" +
                Math.round((share * 100) / views) +
                "%)"
              : "Ranking updates as views arrive."}
          </small>
        </section>
      </div>
      <section className="stripe schedule">
        <div>
          <small>Next production</small>
          <strong>{cfg.paused ? "Paused" : when(s.nextRun)}</strong>
        </div>
        <button className="primary" onClick={() => navigate(2)}>
          <Plus size={16} />
          New episode
        </button>
      </section>
      <section className="insights">
        <h2>
          <Lightbulb size={19} />
          Studio Insights
        </h2>
        <p>
          {views && leaders.length === 1 && avg ? (
            <>
              Episode {leaders[0].number} leads with <b>{best} views</b>,{" "}
              {fmt(best / avg)}× the average.{" "}
              {views < 100
                ? "Recheck after more views before committing to a follow-up."
                : "Test a follow-up on the same topic with a different example."}
            </>
          ) : leaders.length > 1 ? (
            "Episodes " +
            eps(leaders) +
            " share the lead. Compare retention before picking a follow-up."
          ) : (
            "Wait for public views before choosing a follow-up."
          )}
        </p>
        {weakest && weakest.publicViews === 0 && best > 0 ? (
          <p>
            Episode {weakest.number} has no views yet. Check impressions before
            changing its thumbnail.
          </p>
        ) : watched != null ? (
          <p>
            {watched < 40
              ? "Try showing the result in the first few seconds. Compare the next video’s retention."
              : "Keep the opening concise and compare retention across similar lengths."}
          </p>
        ) : null}
        <small>
          {(views ?? 0) < 100 ? "Small sample · " : ""}Videos have different
          release dates. Compare similar time periods.
        </small>
      </section>
      <div className="ovgrid">
        <section>
          <h2>Momentum</h2>
          <div className="numbers two">
            {metric("Views · last 24h", fmt(today))}
            {metric(
              "7-day view growth",
              signed(growth) +
                (baseline > 0 && growth != null
                  ? " (" + fmt((100 * growth) / baseline, "%") + ")"
                  : ""),
            )}
            {metric("Subscribers", fmt(s.subscribers))}
            {metric("Watch hours", hours == null ? "—" : fmt(hours / 60))}
          </div>
          <p>
            Fastest growing ·{" "}
            {rising.length
              ? "EP " + eps(rising) + " (" + signed(fastest) + " in 24h)"
              : today == null
                ? "Awaiting history"
                : "No increase in 24h"}
          </p>
          <small>
            Estimated net changes from syncs. Growth percentage needs a non-zero
            starting count.
          </small>
        </section>
        <section>
          <h2>Viewer engagement</h2>
          <div className="numbers two">
            {metric("Average watched", fmt(watched, "%"))}
            {metric("Thumbnail CTR", fmt(ctr, "%"))}
            {metric("Likes", fmt(sum(videos, (x) => x.likes)))}
            {metric("Comments", fmt(sum(videos, (x) => x.comments)))}
          </div>
          <details>
            <summary>Subscribers gained per video</summary>
            {videos.map((v) => (
              <button key={v.video} onClick={() => open(v)}>
                <span>EP {v.number}</span>
                <span className="clip">{v.title}</span>
                <b>{fmt(v.subscribersGained)}</b>
              </button>
            ))}
          </details>
          <small>
            Reported views and impressions weight the averages. YouTube reports
            can lag. Checked {when(s.analyticsAt)}.
          </small>
        </section>
        <section>
          <h2>Across platforms</h2>
          <div className="platform">
            <small>Channel</small>
            <small>Posts</small>
            <small>Views</small>
            <small>Reach¹</small>
            {["YouTube", "Instagram", "Facebook", "TikTok"].map((name, i) => {
              const k = name.toLowerCase();
              return (
                <div key={k}>
                  <b>{name}</b>
                  <span>
                    {fmt(i ? s.extra?.socialCount?.[k] : videos.length)}
                  </span>
                  <span>{fmt(i ? s.extra?.socialViews?.[k] : views)}</span>
                  <span>{fmt(s.extra?.socialReach?.[k])}</span>
                </div>
              );
            })}
          </div>
          <small>
            Public YouTube episodes and verified Buffer posts. ¹ Reach adds
            individual post audiences, which can overlap. A dash means
            unavailable.
          </small>
        </section>
        <section>
          <div className="stripe">
            <h2>Monetisation</h2>
            <button onClick={() => navigate(4)}>
              Update totals <ChevronRight size={14} />
            </button>
          </div>
          <small>Long-form ad revenue targets</small>
          {(
            [
              ["Subscribers", s.subscribers, 1000],
              ["Valid public hours · 12 months", cfg.eligibleHours, 4000],
            ] as const
          ).map(([label, n, goal]) => (
            <div key={label} className="goal">
              <div className="stripe">
                <small>{label}</small>
                <b>
                  {fmt(n)} / {fmt(goal)}
                </b>
              </div>
              {n != null && <progress value={n} max={goal} />}
            </div>
          ))}
          <div className="numbers">
            {metric("Cost", gbp(cfg.costGBP))}
            {metric("Revenue", gbp(cfg.revenueGBP))}
            {metric("Net", gbp(cash))}
          </div>
          <small>
            Costs, revenue and valid hours use manual totals in Settings.{" "}
            <a
              href="https://support.google.com/youtube/answer/72851?hl=en"
              target="_blank"
              rel="noreferrer"
            >
              YouTube eligibility
            </a>
          </small>
        </section>
      </div>
    </div>
  );
}
