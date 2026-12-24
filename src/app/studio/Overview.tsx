/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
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
export function accounting(
  report: Snapshot["reporting"],
  cfg: Partial<Settings>,
) {
  const cost =
    cfg.costGBP ??
    (report?.minutes!=null && report.chargesGBP!=null
      ? Math.round(
          (report.chargesGBP + (cfg.rateGBP ?? 0) * report.minutes) * 100,
        ) / 100
      : undefined);
  const revenue = cfg.revenueGBP ?? report?.revenueGBP;
  return {
    cost,
    revenue,
    cash: cost != null && revenue != null ? revenue - cost : undefined,
    eligible: cfg.eligibleHours ?? report?.watchHours,
  };
}
const networks = ["Facebook", "Instagram", "YouTube", "TikTok"];
export function platformSummary(s: Snapshot, selected = "All") {
  const publicVideos = s.videos.filter(v => v.visibility === "public");
  const cards = networks.map(name => {
    const key = name.toLowerCase();
    const posts = key === "youtube" ? publicVideos.length : s.extra?.socialCount?.[key];
    const count = key === "youtube"
      ? sum(publicVideos, v => v.publicViews)
      : s.extra?.socialViews?.[key];
    return {name, posts, count, mean: posts && count != null ? count/posts : undefined};
  });
  const complete = cards.every(c => c.count != null);
  const total = complete ? cards.reduce((t,c) => t + Number(c.count),0) : undefined;
  const posts = cards.every(c => c.posts != null)
    ? cards.reduce((t,c) => t + Number(c.posts),0) : undefined;
  const episodes = publicVideos.map(v => {
    const values = cards.filter(c => selected === "All" || selected === c.name)
      .map(c => c.name === "YouTube" ? v.publicViews : s.reporting?.episodes?.[v.number]?.[c.name.toLowerCase()]);
    const count = values.length && values.every(x => x != null)
      ? values.reduce<number>((a,b) => a + Number(b),0) : undefined;
    return {...v, publicViews:count ?? null};
  });
  return {cards, total, posts, episodes};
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
  const [selected, setSelected] = useState("All");
  const {cards,total,posts,episodes} = platformSummary(s, selected);
  const yt = performanceOf(s);
  const {today,growth,fastest,rising,watched,ctr} = yt;
  const {views,avg,ranked,best,leaders,videos,above} = performanceOf({...s,videos:episodes});
  const top = ranked.filter(v => Number(v.publicViews)>0).slice(0, 3),
    share = sum(top, (x) => x.publicViews);
  const hours = sum(yt.videos, (x) => x.estimatedMinutesWatched);
  const scope = selected === "All" ? "All platforms" : selected;
  const missing = videos.length - ranked.length;
  const postViews = selected === "All" ? total : cards.find(c => c.name === selected)?.count;
  const otherViews = postViews != null && views != null && postViews > views ? postViews - views : 0;
  const report = s.reporting;
  const { cost, revenue, cash, eligible } = accounting(report, cfg);
  const platforms = ["YouTube", "Instagram", "Facebook", "TikTok"];
  const byEpisode = yt.videos.map((v) => ({
    ...report?.episodes?.[v.number],
    youtube: v.publicViews,
  }));
  const comparison = platforms.map((name) => {
    const key = name.toLowerCase();
    const rows = videos
      .flatMap((v, i) => {
        const count = (byEpisode[i] as Record<string, number | null>)[key];
        return count == null ? [] : [{ v, count }];
      })
      .sort((a, b) => b.count - a.count);
    return { name, rows };
  });
  const leader = comparison.find(
    (c) =>
      c.name !== "YouTube" &&
      c.rows.length === videos.length &&
      c.rows[0]?.count > 0 &&
      c.rows[0].count > (c.rows[1]?.count ?? 0),
  );
  const baseline = yt.views != null && growth != null ? yt.views - growth : 0;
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
          <span>All platforms · @MPDEEStudio</span>
          <span>All time</span>
        </div>
        <div className="numbers">
          {metric("Total views", fmt(total))}
          {metric("Avg per post", fmt(posts && total != null ? total/posts : undefined))}
          {metric("Posts", fmt(posts))}
        </div>
      </section>
      <div className="channelCards" role="group" aria-label="Filter episode performance">
        {cards.map(({name,count,posts:items,mean}) => (
          <button key={name} type="button" aria-pressed={selected === name}
            onClick={() => setSelected(selected === name ? "All" : name)}>
            <b><i aria-hidden="true"/>{name}</b>
            <span><strong>{fmt(count)}</strong> views</span>
            <span className="shareTrack" aria-hidden="true"><i style={{width: total && count != null ? (100*count/total)+"%" : "0%"}}/></span>
            <small>{fmt(items)} posts · {fmt(mean)} avg</small>
          </button>
        ))}
      </div>
      <div className="stripe scopeLine">
        <small>{total == null ? "Waiting for platform counts. A dash means unavailable." : "Includes shorts. Views are not unique viewers."}</small>
        <small>{selected === "All" ? "Select a platform to filter episodes" :
          <button onClick={() => setSelected("All")}>Show all platforms</button>}</small>
      </div>
      <div className="stripe episodeScope" aria-live="polite">
        <h2>{scope} · Episodes</h2>
        <small>{missing ? fmt(missing)+" awaiting counts" : fmt(avg)+" avg views per episode"}</small>
      </div>
      {otherViews > 0 && (
        <small>{fmt(views)} episode views · {fmt(otherViews)} views from other posts excluded from rankings</small>
      )}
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
              Top episodes
            </h2>
            <button onClick={() => navigate(1)}>
              All videos <ChevronRight size={14} />
            </button>
          </div>
          {!top.length && <p>{missing ? "Waiting for episode views." : "No episode views yet."}</p>}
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
          Studio Insights · {scope}
        </h2>
        <p>
          {missing ? "Episode rankings are provisional until all counts arrive." : views && leaders.length === 1 && avg ? (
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
            "Wait for episode views before choosing a follow-up."
          )}
        </p>
        {!missing && weakest && weakest.publicViews === 0 && best > 0 ? (
          <p>
            Episode {weakest.number} has no views yet on {scope === "All platforms" ? "any platform" : scope}. Check distribution before changing the opening.
          </p>
        ) : selected === "YouTube" && watched != null ? (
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
          <h2>YouTube momentum</h2>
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
          {report && (
            <p>
              {leader
                ? "Episode " +
                  leader.rows[0].v.number +
                  " leads on " +
                  leader.name +
                  " with " +
                  fmt(leader.rows[0].count) +
                  " views. " +
                  (leader.rows[0].count < 100
                    ? "Check again after more plays before changing the format."
                    : yt.leaders.some(v => v.video === leader.rows[0].v.video)
                      ? "It also leads on YouTube. Test a follow-up with a fresh example."
                      : "Compare its opening with the YouTube leader before adapting another lesson.")
                : "Wait for a clear lead in the social reports before choosing a platform-specific follow-up."}
            </p>
          )}
          <small>
            Estimated net changes from syncs. Growth percentage needs a non-zero
            starting count.
          </small>
        </section>
        <section>
          <h2>YouTube engagement</h2>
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
                  <span>{fmt(i ? s.extra?.socialViews?.[k] : yt.views)}</span>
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
          {report && (
            <>
              <details>
                <summary>Compare episode editions</summary>
                <div className="comparison">
                  <table>
                    <thead>
                      <tr>
                        <th>Ep</th>
                        {platforms.map((name) => (
                          <th key={name}>{name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {videos.map((v, i) => (
                        <tr key={v.video}>
                          <th>{v.number}</th>
                          {platforms.map((name) => (
                            <td key={name}>
                              {fmt(
                                (byEpisode[i] as Record<string, number | null>)[
                                  name.toLowerCase()
                                ],
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <small>
                  Lifetime views by episode. Platforms count plays differently.
                  Split parts are added together. Shorts are excluded.
                </small>
                {comparison.map(({ name, rows }) => (
                  <p key={name}>
                    {name} · {rows.length} of {videos.length} reported
                    {rows[0]?.count > 0
                      ? " · Top " +
                        eps(
                          rows
                            .filter((r) => r.count === rows[0].count)
                            .map((r) => r.v),
                        )
                      : ""}
                  </p>
                ))}
              </details>
              <details>
                <summary>Reporting connections</summary>
                <p>Buffer · {report.buffer}</p>
                {Object.entries(report.sources).map(([name, status]) => (
                  <p key={name}>
                    {name} · {status}
                  </p>
                ))}
              </details>
            </>
          )}
        </section>
        <section>
          <div className="stripe">
            <h2>Monetisation</h2>
            <button onClick={() => navigate(4)}>
              Update totals <ChevronRight size={14} />
            </button>
          </div>
          <small>YouTube long-form ad revenue targets</small>
          {(
            [
              ["Subscribers", s.subscribers, 1000],
              [
                cfg.eligibleHours != null
                  ? "Earn hours · manual"
                  : "Est. watch hours · 365 days",
                eligible,
                4000,
              ],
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
            {metric("Cost", gbp(cost))}
            {metric("Revenue", gbp(revenue))}
            {metric("Net", gbp(cash))}
          </div>
          <small>
            {cfg.costGBP != null
              ? "Manual cost. "
              : report?.minutes!=null && report.chargesGBP!=null
                ? "Recorded costs for " +
                  fmt(report.minutes) +
                  " finished minutes" +
                  (cfg.rateGBP != null
                    ? " at " + gbp(cfg.rateGBP) + "/min plus logged charges. "
                    : " plus logged charges. Unmetered costs excluded. ")
                : "Waiting for cost records. "}
            {cfg.revenueGBP != null
              ? "Manual revenue. "
              : report?.revenueStatus}{" "}
            {report?.checked && <>Checked {when(report.checked)}. </>}
            {cfg.eligibleHours == null &&
              "Watch time is an estimate for tracked public lessons. Verify qualifying hours in YouTube Earn. "}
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
