"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import {
  AudioLines,
  RefreshCw,
  LogOut,
  Mail,
  Video as VideoIcon,
} from "lucide-react";

export type PlatformStats = {
  id: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
};

export type OddMinuteVideo = {
  number: string;
  title: string;
  youtube: PlatformStats | null;
  tiktok: PlatformStats | null;
};

export type OddMinuteSnapshot = {
  asof: string;
  youtubeChannelId: string | null;
  tiktokHandle: string | null;
  videos: OddMinuteVideo[];
};

export type OddMinuteState = {
  snapshot: OddMinuteSnapshot | null;
  seen: string;
  history: { day: string; metrics: OddMinuteSnapshot }[];
};

function total(videos: OddMinuteVideo[], platform: "youtube" | "tiktok") {
  const posts = videos.map(v => v[platform]).filter(p => p != null);
  return !posts.length || posts.some(p => p.views == null)
    ? "—" : val(posts.reduce((sum,p) => sum + (p.views ?? 0),0));
}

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

export default function OddMinuteStudio({ signed }: { signed: boolean }) {
  const [data, set] = useState<OddMinuteState>();
  const [busy, wait] = useState(false);
  const [msg, say] = useState("");
  const [otp, code] = useState("");
  const [sent, show] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/studio/odd-minute", { cache: "no-store" });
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
    if (!signed) return;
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
      if (path === "auth/sign-in/email-otp" || path === "auth/sign-out") {
        location.replace("/studio/odd-minute");
        return;
      }
      if (path.startsWith("auth/email-otp")) {
        show(true);
        code("");
        say("Check the Odd Minute inbox. Your code expires in five minutes.");
        return;
      }
      say(result.message || "Updated successfully.");
      await refresh();
    } catch (e) {
      say(e instanceof Error ? e.message : "Try again shortly.");
    } finally {
      wait(false);
    }
  }

  const brand = (
    <Link className="stbrand" href="/">
      <i>
        <AudioLines size={25} />
      </i>
      Odd Minute <span>Studio</span>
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
          <small className="eyeline">ODD MINUTE TRACKING</small>
          <h1>Odd Minute sign in</h1>
          <p>Track your five stories on YouTube and TikTok.</p>
          {sent && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                post("auth/sign-in/email-otp", { workspace: "odd-minute", otp });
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
            onClick={() =>
              post("auth/email-otp/send-verification-otp", {
                workspace: "odd-minute",
              })
            }
          >
            <Mail size={18} />
            {sent ? "Send a new code" : "Email a sign-in code"}
          </button>
          {notice}
          <small>Private workspace · Read-only access</small>
        </section>
      </main>
    );

  const s = data?.snapshot,
    vs = s?.videos || [],
    online = data?.seen && Date.now() - Date.parse(data.seen) < 35 * 60000;

  return (
    <div className="st">
      <header>
        <div>
          {brand}
          <div className="tools">
            <small>{online ? "Recent sync" : "Awaiting update"}</small>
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
        <div className="line">
          <h1>Film performance</h1>
          <small>Last sync {when(data?.seen)} · UK time</small>
        </div>
        {notice}
        {!data && <p>Loading Odd Minute Studio…</p>}
        {data && !s && <p>Waiting for the first update.</p>}
        {s && data && (
          <>
            <section className="om-list">
              <div className="line">
                <h2>Five pilot films</h2>
                <small>Views across linked posts · YouTube {total(vs,"youtube")} · TikTok {total(vs,"tiktok")}</small>
              </div>
              {vs.map(v => (
                <article key={v.number}>
                  <div className="om-name">
                    {v.youtube ? <img src={"https://i.ytimg.com/vi/"+v.youtube.id+"/hqdefault.jpg"} alt="" width={80} height={60} /> : <VideoIcon size={24} />}
                    <div><small>Episode {v.number}</small><h3>{v.title}</h3></div>
                  </div>
                  {(["youtube","tiktok"] as const).map(platform => {
                    const item = v[platform], yt = platform === "youtube";
                    const label = yt ? "YouTube" : "TikTok";
                    return <div key={platform}>
                      {item ? <>
                        <a target="_blank" rel="noreferrer" href={yt ? "https://youtu.be/"+item.id : "https://www.tiktok.com/@"+s.tiktokHandle+"/video/"+item.id}>{label} ↗</a>
                        <dl>{(["views","likes","comments"] as const).map(key =>
                          <div key={key}><dt>{key}</dt><dd>{val(item[key])}</dd></div>)}</dl>
                      </> : <><strong>{label}</strong><p>Awaiting upload</p></>}
                    </div>;
                  })}
                </article>
              ))}
              <small>Updated {when(s.asof)} · A dash means the figure is unavailable.</small>
            </section>
            {data.history.length > 0 && <section className="om-list">
              <h2>Daily views to date</h2>
              <table><thead><tr><th>UK day</th><th>YouTube</th><th>TikTok</th></tr></thead>
                <tbody>{[...data.history].reverse().map(h => <tr key={h.day}>
                  <td>{h.day}</td><td>{total(h.metrics.videos,"youtube")}</td><td>{total(h.metrics.videos,"tiktok")}</td>
                </tr>)}</tbody>
              </table>
            </section>}
          </>
        )}
      </main>
    </div>
  );
}
