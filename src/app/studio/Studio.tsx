"use client";
/* eslint-disable @next/next/no-img-element */
import { PublishingSettings, type Preferences } from "../Publishing";
import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import {
  LayoutDashboard,
  Clapperboard,
  ChartNoAxesCombined,
  SlidersHorizontal,
  AudioLines,
  ArrowUpRight,
  RefreshCw,
  LogOut,
  Mail,
  Radio,
  ShoppingBag,

  Play,
  ChevronRight,
  Check,

} from "lucide-react";
import OwnerLab from "./OwnerLab";
import Overview from "./Overview";
import {StoryChoice,PrivateFilm} from "./StoryChoice";
import type {Story} from "../api/studio/research";
import ResearchResult from "./ResearchResult";
import Commerce from "./Commerce";
export type Video = {
  views?:number; subscribersGained?:number;
  number: string;
  video: string;
  title: string;
  visibility: string;
  publicViews: number | null;
  likes?: number;
  comments?: number;
  estimatedMinutesWatched?: number;
  averageViewPercentage?: number;
  averageViewDuration?: number;
  retention30?: number;
  ctr?: number;
  impressions?: number;
  script: string;
  description: string;
  thumbs: string[];
  decision: string;
  review: string;
  publishedAt: string;
  duration: string;
  production: string;
};
export type Settings = {
  rateGBP?:number; costGBP?: number; revenueGBP?: number; eligibleHours?:number;
  frequency: string;
  approval: string;
  paused: boolean;
  narrator: string;
  duration: number;
  email: boolean;
  telegram: boolean;
};
export type Snapshot = {
  commerce?: unknown;
  reporting?: {
    revenueGBP?:number; watchHours?:number; checked?:string; start?:string;
    minutes:number|null; chargesGBP:number|null; buffer:string; revenueStatus:string;
    sources:Record<string,string>; episodes:Record<string,Record<string,number>>;
    reach?:Record<string,number>;
  };
  extra?:Partial<Record<"day"|"week"|"socialViews"|"socialReach"|"socialCount",Record<string,number>|null>>;
  social?: { checked: string; channels: Record<string,string> } | null;
  videos: Video[];
  asof: string;
  subscribers?: number;
  nextRun: string;
  analyticsAt: string;
  warning?: string;
  stages: string[];
  lastRun?: string;
};
type State = {
  snapshot: Snapshot | null;
  settings: Settings;
  publishing?: Preferences;
  seen: string;
  jobs: {
    stories?:Story[];
    draft?:Story;
    id: string;
    kind: string;
    payload: string;
    status: string;
    message: string;
    updated: string;
  }[];
  events: { id: number; message: string; at: string }[];
  history: { day: string; metrics: Snapshot }[];
};
const sections = ["Overview", "Videos", "Production", "Analytics", "Settings", "Commerce"];
const commercePage = sections.indexOf("Commerce");
const icons = [
  LayoutDashboard,
  Clapperboard,
  Radio,
  ChartNoAxesCombined,
  SlidersHorizontal,
  ShoppingBag,
];
const when = (x?: string) =>
  x
    ? new Date(x).toLocaleString("en-GB", {
        timeZone: "Europe/London",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Awaiting sync";
const val = (x?: number | null, unit = "") =>
  x == null
    ? "—"
    : x.toLocaleString("en-GB", { maximumFractionDigits: 2 }) + unit;
const total = (
  vs: Video[],
  field: "publicViews" | "estimatedMinutesWatched",
) =>
  vs.length && vs.every((v) => v[field] != null)
    ? vs.reduce((a, v) => a + Number(v[field]), 0)
    : undefined;
function stat(label: string, value: string, note = "") {
  return (
    <div className="metric" key={label}>
      <small>{label}</small>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}
export default function Studio({
  signed,
  google,
}: {
  signed: boolean;
  google: boolean;
}) {
  const [page, go] = useState(0),
    [data, set] = useState<State>(),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [otp, code] = useState(""),
    [sent, show] = useState(false),
    [selected, select] = useState(""),
    [topic, edit] = useState(""),
    [draft, update] = useState<Settings>();
  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/studio", { cache: "no-store" });
      if (r.status === 403) {
        location.reload();
        return;
      }
      if (!r.ok) throw Error();
      set(await r.json());
    } catch {
      say("Refresh failed. Showing the last available data.");
    }
  }, []);
  useEffect(() => {
    if (!signed) {
      if (location.search.includes("error"))
        say("Google sign-in failed. Use the owner account or request a code.");
      return;
    }
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 120000);
    return () => clearInterval(timer);
  }, [refresh, signed]);
  async function post(path: string, body: object = {}) {
    wait(true);
    say("");
    try {
      const r = await fetch("/api/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok)
        throw Error(
          r.status === 429
            ? "Too many attempts. Try again in five minutes."
            : signed
              ? "Request declined. Refresh and try again."
              : "Sign-in failed. Check your code or request another.",
        );
      const result = await r.json();
      if (path === "auth/sign-in/social") {
        location.assign(result.url);
        return;
      }
      if (path === "auth/sign-in/email-otp" || path === "auth/sign-out") {
        location.replace("/studio");
        return;
      }
      if (path.startsWith("auth/email-otp")) {
        show(true);
        code("");
        say("Check the owner inbox. Your code expires in five minutes.");
        return;
      }
      say(result.message || "Other sessions signed out.");
      update(undefined);
      edit("");
      await refresh();
    } catch (e) {
      say(e instanceof Error ? e.message : "Try again shortly.");
    } finally {
      wait(false);
    }
  }
  const action = (kind: string, payload: string) =>
    post("studio", { kind, payload, id: crypto.randomUUID() });
  const brand = (
    <Link className="stbrand" href="/">
      <i>
        <AudioLines size={25} />
      </i>
      MPDEE <span>Studio</span>
    </Link>
  );
  const notice = msg && (
    <button className="notice" role="status" onClick={() => say("")}>
      {msg} ×
    </button>
  );
  if (!signed)
    return (
      <main className="st login">
        <section>
          {brand}
          <small className="eyeline">MPDEE CREATIVE</small>
          <h1>Studio sign in</h1>
          <p>Manage your channel, review episodes and plan the next release.</p>
          {google && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => post("auth/sign-in/social")}
            >
              Continue with Google <ArrowUpRight size={19} />
            </button>
          )}
          {sent && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                post("auth/sign-in/email-otp", { otp });
              }}
            >
              <label>
                Six-digit code
                <input
                  required
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={otp}
                  onChange={(e) => code(e.target.value)}
                />
              </label>
              <button className="primary" disabled={busy}>
                Sign in
              </button>
            </form>
          )}
          <button
            disabled={busy}
            onClick={() => post("auth/email-otp/send-verification-otp")}
          >
            <Mail size={18} />
            {sent ? "Send a new code" : "Email me a sign-in code"}
          </button>
          {notice}
          <small>Private workspace · Owner access only</small>
        </section>
      </main>
    );
  const s = data?.snapshot,
    vs = s?.videos || [],
    v = vs.find((v) => v.video === selected),
    cfg = draft || data?.settings;
  const online = data?.seen && Date.now() - Date.parse(data.seen) < 35 * 60000;

  const top = [...vs].sort(
    (a, b) => (b.publicViews || 0) - (a.publicViews || 0),
  );
  function navigate(i: number, id = "") {
    go(i);
    select(id);
    say("");
    window.scrollTo(0, 0);
  }
  const activity = (
    <section>
      <h2>Activity</h2>
      {!data?.events.length && <p>No dashboard changes yet.</p>}
      {data?.events.map((e) => (
        <div className="event" key={e.id}>
          <small>{when(e.at)}</small> <ResearchResult message={e.message} />
        </div>
      ))}
    </section>
  );
  return (
    <div className="st">
      <header>
        <div>
          {brand}
          <div className="tools">
            <small>{online ? "● Server online" : "○ Server offline"}</small>
            <button
              aria-label="Refresh dashboard"
              onClick={() => {
                say("");
                refresh();
              }}
            >
              <RefreshCw size={17} />
            </button>
            <button aria-label="Sign out" onClick={() => post("auth/sign-out")}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </header>
      <main>
        <nav aria-label="Studio sections">
          {sections.map((t, i) => {
            const Icon = icons[i];
            return (
              <button
                key={t}
                aria-pressed={i === page}
                onClick={() => navigate(i)}
              >
                <Icon size={18} />
                {t}
              </button>
            );
          })}
        </nav>
        <div className="line">
          <h1>{sections[page]}</h1>
          <small>UK time · Last sync {when(data?.seen)}</small>
        </div>
        {notice}
        {!data && <p>Loading Studio…</p>}
        {data && !s && (
          <p>Waiting for MPDEE-SERVER to send the first snapshot.</p>
        )}
        {s && (!online || s.warning) && (
          <p className="notice">
            {s.warning || "Server offline. Showing the last saved snapshot."}
          </p>
        )}
        {data && page === commercePage && <Commerce snapshot={s?.commerce} />}
        {data && cfg && (
          <>
            {page === 0 && (
              <>
                {s && <OwnerLab s={s} jobs={data.jobs} history={data.history}/> }
                {s && <Overview snapshot={s} settings={data.settings} navigate={navigate} when={when}/>}
                <section className="commerce-shortcut" aria-labelledby="commerce-shortcut">
                  <div>
                    <h2 id="commerce-shortcut">UK Commerce</h2>
                    <p>Review readiness, research and trial results.</p>
                  </div>
                  <button onClick={() => navigate(commercePage)}>
                    Open Commerce <ChevronRight size={16} aria-hidden />
                  </button>
                </section>
                <div className="line">
                  <h2>Latest episodes</h2>
                  <button onClick={() => navigate(1)}>
                    View all <ChevronRight size={16} />
                  </button>
                </div>
              </>
            )}
            {(page === 0 || page === 1) && !v && (
              <div className="covers">
                {[...vs]
                  .reverse()
                  .slice(0, page ? undefined : 3)
                  .map((x) => (
                    <button key={x.video} onClick={() => navigate(1, x.video)}>
                      <img src={x.thumbs[0]} alt="" />
                      <div>
                        <small>
                          EP {x.number} · {x.visibility} · {val(x.publicViews)}{" "}
                          views
                        </small>
                        <h3>{x.title}</h3>
                      </div>
                    </button>
                  ))}
              </div>
            )}
            {page === 0 && activity}
            {page === 1 && v && (
              <section>
                <button onClick={() => select("")}>← All episodes</button>
                <h2>{v.title}</h2>
                { /^(0[1-9]|10)$/.test(v.number) && <div className="tools">
                  <a download href={"/excel/"+v.number+".xlsx"}>Practice workbook (.xlsx)</a>
                  <a href="/excel/">All lessons and CSV files ↗</a>
                </div>}
                <p>
                  {v.production} · {v.visibility} · {when(v.publishedAt)} ·{" "}
                  {v.duration.replace("PT", "").toLowerCase()}
                </p>
                <div className="covers">
                  {v.thumbs.map((url, i) => (
                    <img key={i} src={url} alt={"Cover " + (i + 1)} />
                  ))}
                </div>
                <div className="tools">
                  <a
                    className="primary"
                    rel="noreferrer"
                    target="_blank"
                    href={"https://youtu.be/" + v.video}
                  >
                    <Play size={16} />
                    Preview
                  </a>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={
                      "https://studio.youtube.com/video/" + v.video + "/edit"
                    }
                  >
                    YouTube Studio ↗
                  </a>
                  {v.visibility === "private" && (
                    <span>Private · release disabled</span>
                  )}
                </div>
                <div className="stats">
                  {stat("Views", val(v.publicViews))}
                  {stat("Likes", val(v.likes))}
                  {stat("Comments", val(v.comments))}
                  {stat("Average duration", val(v.averageViewDuration, "s"))}
                  {stat("Viewed", val(v.averageViewPercentage, "%"))}
                  {stat("30s retention", val(v.retention30, "%"))}
                  {stat("Impressions", val(v.impressions))}
                  {stat("CTR · provisional", val(v.ctr, "%"))}
                </div>
                <p>
                  {v.decision} Review due {v.review || "after release"}.
                </p>
                <details>
                  <summary>Narration</summary>
                  <pre>{v.script}</pre>
                </details>
                <details>
                  <summary>Description and chapters</summary>
                  <pre>{v.description}</pre>
                </details>
              </section>
            )}
            {page === 2 && (
              <>
                <section>
                  <h2>New episode</h2>
                  <p>
                    Save a topic, request research or queue a production brief.
                    The owner operator checks each request on MPDEE-SERVER. Publishing
                    requires review.
                  </p>
                  <textarea rows={4} style={{width:"100%",font:"inherit",padding:12,resize:"vertical"}}
                    aria-describedby="topic-help" aria-invalid={topic.length>500}
                    aria-label="Topic"
                    value={topic}
                    onChange={(e) => edit(e.target.value)}
                    placeholder="What problem should the tutorial solve?"
                  />
                  <p id="topic-help" aria-live="polite">{topic.length}/500 for research · 200 for ideas and episodes. {topic.length>500 ? `Remove ${topic.length-500} characters. Your text is intact.` : topic.length>200 ? "Research only at this length." : ""}</p>
                  <div className="tools">
                    {["idea", "research", "create"].map((k, i) => (
                      <button
                        key={k}
                        disabled={busy || topic.trim().length < 4 || topic.length>(k==="research"?500:200)}
                        className={i === 2 ? "primary" : ""}
                        onClick={() => action(k, topic)}
                      >
                        {["Save idea", "Research", "Queue episode"][i]}
                      </button>
                    ))}
                  </div>
                </section>
                <section>
                  <h2>Social publishing</h2>
                  <p>Buffer Free · 10 scheduled posts per channel</p>
                  {s?.social ? <>
                    {["Instagram","TikTok","Facebook"].map(label => (
                      <p key={label}><strong>{label}</strong> · {s.social?.channels[label.toLowerCase()] ?? "Unknown"}</p>
                    ))}
                    <small>Last connection check {when(s.social.checked)}</small>
                  </> : <p>Connection check unavailable</p>}
                  <p>Only reviewed clips can go to verified MPDEE profiles. Check the queue in Buffer before retrying a post.</p>
                  <div className="tools"><a href="https://publish.buffer.com/settings/channels" target="_blank" rel="noreferrer">Manage channels ↗</a>
                    <a href="/excel/">Practice library ↗</a></div>
                  </section>
                  <section>
                  <h2>Production queue</h2>
                  {s?.stages.map((x) => (
                    <p key={x}>{x}</p>
                  ))}
                  {!data.jobs.length && <p>No requests yet.</p>}
                  {data.jobs.map((j) => (
                    <article key={j.id}>
                      <small>
                        {when(j.updated)} · {j.kind} · {j.status}
                      </small>
                      <h3>{j.payload}</h3>
                      {j.kind === "research" && j.status === "completed" ? <ResearchResult message={j.message}
                        actions={j.stories?.map(story=><StoryChoice key={story.revision} story={story} busy={busy}
                          saved={data.jobs.some(job=>job.draft?.revision===story.revision)}
                          submit={body=>post("studio",body)}/>)} /> : j.draft ? <PrivateFilm reason={j.message} story={j.draft} id={j.id} status={j.status} paused={data.settings.paused} busy={busy} submit={body=>post("studio",body)}/> : <p>{j.message}</p>}
                      {j.kind === "research-film" || j.kind === "approve" ? null : j.status === "failed" ? (
                        <button
                          disabled={busy}
                          onClick={() => action("retry", j.id)}
                        >
                          Retry after checks
                        </button>
                      ) : (
                        j.kind !== "create" &&
                        j.kind !== "approve" && (
                          <button
                            onClick={() => {
                              edit(j.payload);
                              window.scrollTo(0, 0);
                            }}
                          >
                            Use topic
                          </button>
                        )
                      )}
                    </article>
                  ))}
                </section>
                {activity}
              </>
            )}
            {page === 3 && (
              <>
                <section>
                  <h2>Episode comparison</h2>
                  <p>
                    Lifetime figures sorted by views. Compare similar release
                    dates. A dash means data is unavailable. CTR units await
                    verification.
                  </p>
                  <small>Analytics checked {when(s?.analyticsAt)}</small>
                  {top.map((x) => (
                    <article key={x.video}>
                      <button onClick={() => navigate(1, x.video)}>
                        #{x.number} {x.title} ↗
                      </button>
                      <div className="bar">
                        <i
                          style={{
                            width:
                              (100 * (x.publicViews || 0)) /
                                (top[0].publicViews || 1) +
                              "%",
                          }}
                        />
                      </div>
                      <b>{val(x.publicViews)} views</b> ·{" "}
                      {val(x.estimatedMinutesWatched, " min")} · CTR{" "}
                      {val(x.ctr, "%")} · 30s {val(x.retention30, "%")}
                      <p>
                        14-day review · {x.review || "Pending"} · {x.decision}
                      </p>
                    </article>
                  ))}
                </section>
                <section>
                  <h2>Daily snapshots</h2>
                  <p>
                    Latest totals saved each day. Watch figures may arrive
                    later.
                  </p>
                  {(
                    [
                      "views",
                      "subscribers",
                      "minutes",
                      "ctr",
                      "retention",
                    ] as const
                  ).map((k, i) => {
                    const points = data.history.map(({ day, metrics: m }) => {
                      const values = m.videos
                        .map((x) => (k === "ctr" ? x.ctr : x.retention30))
                        .filter((v): v is number => v != null);
                      return {
                        day,
                        y:
                          i === 0
                            ? total(m.videos, "publicViews")
                            : i === 1
                              ? m.subscribers
                              : i === 2
                                ? total(m.videos, "estimatedMinutesWatched")
                                : values.length
                                  ? values.reduce((a, b) => a + b, 0) /
                                    values.length
                                  : undefined,
                      };
                    });
                    const max = Math.max(1, ...points.map((x) => x.y || 0));
                    return (
                      <article key={k}>
                        <b>
                          {
                            [
                              "Views",
                              "Subscribers",
                              "Watch minutes",
                              "Mean episode CTR · provisional",
                              "Mean episode retention at 30s",
                            ][i]
                          }
                        </b>
                        <div className="plot">
                          {points.map((x) => (
                            <div key={x.day} title={x.day}>
                              <small>{val(x.y, i > 2 ? "%" : "")}</small>
                              <i style={{ height: (60 * (x.y || 0)) / max }} />
                              <small>{x.day.slice(5)}</small>
                            </div>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </section>
              </>
            )}
            {page === 4 && (
              <>
                <section>
                  <PublishingSettings key={data.publishing?.revision ?? 0} saved={data.publishing} busy={busy} submit={body=>post("studio",body)} />
                  <h2>Production</h2>
                  <p>@MPDEEStudio · MPDEE-SERVER · 09:00 UK</p>
                  <p>
                    Latest release {when(vs.at(-1)?.publishedAt)} · Next cycle{" "}
                    {data.settings.paused ? "Paused" : when(s?.nextRun)}
                  </p>
                  <div className="fields">
                    {(
                      ["frequency", "approval", "narrator", "duration"] as const
                    ).map((k, i) => (
                      <label key={k}>
                        {
                          [
                            "Production days",
                            "Release hold",
                            "British narrator",
                            "Target minutes",
                          ][i]
                        }
                        <select
                          disabled={k === "narrator"}
                          value={k === "narrator" ? "auto" : cfg[k]}
                          onChange={(e) =>
                            update({
                              ...cfg,
                              [k]:
                                i === 3
                                  ? Number(e.target.value)
                                  : e.target.value,
                            })
                          }
                        >
                          {[
                            ["both", "Tuesday", "Friday"],
                            ["manual"],
                            ["auto"],
                            ["8", "9", "10", "11", "12", "13", "14", "15"],
                          ][i].map((x) => (
                            <option key={x} value={x}>
                              {x === "auto" ? "Automatic per video" : x === "both"
                                ? "Tuesday and Friday"
                                : x === "automatic"
                                  ? "Codex review"
                                  : x === "manual"
                                    ? "Publishing disabled"
                                    : x.replace(/^b[fm]_/, "")}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  {(["paused", "telegram", "email"] as const).map((k, i) => (
                    <label className="tick" key={k}>
                      <input
                        type="checkbox"
                        checked={cfg[k]}
                        onChange={(e) =>
                          update({ ...cfg, [k]: e.target.checked })
                        }
                      />
                      {
                        [
                          "Pause production",
                          "Telegram production updates",
                          "Email production updates",
                        ][i]
                      }
                    </label>
                  ))}
                  <h3>Monetisation and costs</h3>
                  <p>Optional overrides for production cost, revenue and YouTube Earn hours. Clear an override to resume automatic estimates. Set a rate to include production time in your costs.</p>
                  <div className="fields">
                    {(["costGBP","revenueGBP","eligibleHours","rateGBP"] as const).map((k,i)=><label key={k}>{["Production cost (£)","Revenue (£)","Valid hours (12 months)","Cost per finished minute (£)"][i]}
                    <input type="number" min="0" step="0.01" placeholder="Unknown" value={cfg[k]??""} onChange={e=>update({...cfg,[k]:e.target.value===""?undefined:e.target.valueAsNumber})}/></label>)}
                  </div>
                  <button
                    disabled={busy || !draft}
                    className="primary"
                    onClick={() =>
                      post("studio", { kind: "settings", settings: cfg })
                    }
                  >
                    <Check size={18} />
                    Save settings
                  </button>
                  <p>
                    Changes apply on the next server sync, normally within 15
                    minutes.
                  </p>
                </section>
                <section>
                  <h2>Access</h2>
                  <p>
                    admin@mpdee.co.uk · Sessions expire after 30 days of
                    inactivity.
                  </p>
                  <button
                    disabled={busy}
                    onClick={() => post("auth/revoke-other-sessions")}
                  >
                    Sign out other devices
                  </button>
                </section>
                {activity}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
