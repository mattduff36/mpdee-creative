"use client";
import { useState } from "react";
import {
  blank,
  Notes,
  networks,
  evidence,
  money,
  direction, ages, metrics, exact, changeNote, restoreNotes,
} from "./ownerStudy";
import type { Snapshot } from "./Studio";
export function save(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export default function OwnerLab({
  s,
  jobs,
  history,
}: {
  s: Snapshot;
  jobs: { kind: string; status: string; id: string }[];
  history: { day: string; metrics: Snapshot }[];
}) {
  const [book, setBook] = useState<ReturnType<typeof evidence>>();
  const [n, set] = useState(blank),
    [msg, say] = useState("");
  const edit = (k: keyof Notes, v: string) =>
    set((old) => changeNote(old, k, v));
  const field = (k: keyof Notes, label: string, opts?: readonly string[]) => (
    <label>
      {label}
      {opts ? (
        <select value={n[k]} onChange={(e) => edit(k, e.target.value)}>
          {opts.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : k === "facts" ? (
        <textarea
          maxLength={499}
          rows={4}
          value={n[k]}
          onChange={(e) => edit(k, e.target.value)}
        />
      ) : (
        <input
          maxLength={250}
          type={k === "checked" ? "date" : "text"}
          value={n[k]}
          onChange={(e) => edit(k, e.target.value)}
        />
      )}
    </label>
  );
  const videos = s.videos
    .filter((v) => v.visibility === "public" && v.publicViews != null)
    .sort((a, b) => Number(b.publicViews) - Number(a.publicViews));
  const prev = history
    .filter(
      (h) => h.day < s.asof.slice(0, 10) && h.metrics?.subscribers != null,
    )
    .sort((a, b) => b.day.localeCompare(a.day))[0];
  const result = direction(n);
  const chosen = n.pick === "A" ? n.hookA : n.hookB;
  return (
    <details className="ownerLab">
      <summary>Channel review & private production</summary>
      <p>
        Owner only · no uploads. Save your notes before leaving this view.
        Import channel.json or your saved review to restore it.
      </p>
      <label>
        Private evidence or review
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              if (f.size > 65536) throw Error();
              const x = JSON.parse(await f.text());
              const data = evidence(x.book ?? x);
              const notes = x.book ? restoreNotes(x.notes) : undefined;
              setBook(data);
              if (notes) set(notes);
              say("Loaded privately on this device.");
            } catch {
              say("Invalid evidence. Previous review retained.");
            }
          }}
        />
      </label>
      <p role="status">{msg}</p>
      {book && (
        <>
          <p>{book.audit}</p>
          <p>
            {book.native} · historical only. Receipt scan{" "}
            {book.generated.slice(0, 10)}. Distribution and eligibility require
            separate checks.
          </p>
        </>
      )}
      <p>
        YouTube detail {s.analyticsAt || "unknown"} ·{" "}
        {Date.now() - Date.parse(s.analyticsAt) <= 21600000
          ? "within six hours"
          : "refresh overdue or unknown"}
        . Subscriber change{" "}
        {prev && s.subscribers != null
          ? s.subscribers -
            Number(prev.metrics.subscribers) +
            " since " +
            prev.day
          : "unknown"}
        .
      </p>
      <p>
        {videos.length > 1 &&
        videos[0].publicViews !== videos[videos.length - 1].publicViews
          ? "Tracked YouTube range · " +
            videos[0].title +
            " (" +
            videos[0].publicViews +
            ") to " +
            videos[videos.length - 1].title +
            " (" +
            videos[videos.length - 1].publicViews +
            "). Leader average viewed " +
            (videos[0].averageViewPercentage == null
              ? "unknown"
              : videos[0].averageViewPercentage + "%") +
            ". Different ages can skew this."
          : "No distinct YouTube range yet."}
      </p>
      <p>
        Queue ·{" "}
        {jobs
          .slice(0, 5)
          .map((j) => j.kind + " / " + j.status)
          .join(", ") || "No recent jobs"}
      </p>
      {book &&
        networks.map((net) => {
          const rows = book.rows.filter((r) => r.network === net);
          const known = rows.flatMap((r) =>
            r.views === null ? [] : [r.views],
          );
          return (
            <details key={net}>
              <summary>
                {net} · {rows.filter((r) => r.status.startsWith("Sent")).length}{" "}
                sent / 10 ·{" "}
                {known.length
                  ? "views " + Math.min(...known) + "–" + Math.max(...known)
                  : "views unknown"}
              </summary>
              {rows.map((r) => (
                <p key={r.episode}>
                  <strong>
                    {r.episode} · {r.title}
                  </strong>
                  <br />
                  {r.status} · {r.views ?? "Unknown"} views
                </p>
              ))}
            </details>
          );
        })}
      <details>
        <summary>TikTok phone check</summary>
        <p>
          Compare Account Check and individual eligibility notices against the
          listed IDs. A public listing alone does not establish recommendation
          eligibility. Hold retries.
        </p>
        {field("scope", "Account or video ID")}
        {field("checked", "Checked on")}
        {field("finding", "Finding", [
          "Unknown",
          "No notice seen",
          "Restriction shown",
          "Ineligible notice",
          "Appeal pending",
        ])}
        {field("note", "Evidence reference, no personal data")}
      </details>
      <details>
        <summary>Settled receipts & costs</summary>
        {field("receipt", "Statement reference and period")}
        {field("income", "Attributable settled GBP after refunds")}
        {field("expense", "Documented cost GBP")}
        <p>{money(n)} · manually entered. Keep estimates separate.</p>
      </details>
      <details>
        <summary>Compare the first three seconds</summary>
        <p>
          Change only the opening. Match audience, format and platform. Use the same
          time window from each publication. Make 72 hours the main check.
        </p>
        <p>
          Manual entries only. Choose exact counts only when the report gives both
          first starts and how many of those starts reached three seconds, once per
          start. Never multiply views by a percentage. Changing the source, ID or
          window clears that opening’s counts. Save each checkpoint first.
        </p>
        <p>
          YouTube retention can take 1–2 days. Stayed to watch has no exact
          three-second threshold in its definition. Replays can push retention
          over 100%. If only a proxy is available, leave counts blank.
        </p>
        {n.legacy && (
          <details>
            <summary>Earlier figures · excluded from comparison</summary>
            <p>Original ID, starts and holds. Report definitions were not recorded.</p>
            <code>{n.legacy}</code>
          </details>
        )}
        {(["A", "B"] as const).map((v) => (
          <section key={v} aria-label={"Opening " + v}>
            <h4>Opening {v}</h4>
            {field(v === "A" ? "network" : "networkB", v + " platform", networks)}
            {field(v === "A" ? "a" : "b", v + " native ID")}
            {field(v === "A" ? "age" : "ageB", v + " hours covered since posting", ages)}
            {field(`metric${v}`, v + " available metric", metrics)}
            {field(`report${v}`, v + " report name and date")}
            {n[`metric${v}`] === exact ? (
              <>
                {field(`starts${v}`, v + " first starts")}
                {field(`held${v}`, v + " reached three seconds")}
              </>
            ) : (
              <p>Exact counts not available for {v}. No estimate used.</p>
            )}
          </section>
        ))}
        <p>
          Screening rule · lead over five points and 1.96 standard errors, at
          least five holds and drops each. Audience differences can explain a
          lead.
        </p>
      </details>
      <p aria-live="polite">{result}</p>
      <h3>Next private brief</h3>
      <p>
        {videos[0]?.publicViews
          ? "Try the problem behind “" +
            videos[0].title +
            "” with a different example."
          : "Try one practical problem."}{" "}
        Show the error first versus the result first. Resolve it with a check
        viewers can repeat. Treat this as a hypothesis.
      </p>
      {field("title", "Topic")}
      {field("audience", "Audience")}
      {field("facts", "Facts and useful takeaway")}
      {field("source", "Evidence URL")}
      {field("hookA", "A · problem first")}
      {field("hookB", "B · result first")}
      {field("pick", "Opening to take forward", ["A", "B"])}
      <button
        disabled={!book}
        onClick={() => save("owner-review", { book, notes: n })}
      >
        Save review with evidence
      </button>
      <button
        disabled={
          ![n.title, n.audience, n.facts, chosen, n.hookA, n.hookB].every((v) =>
            v.trim(),
          ) ||
          n.hookA.trim() === n.hookB.trim() ||
          !n.source.startsWith("https://")
        }
        onClick={() =>
          save("owner-brief", {
            version: 1,
            title: n.title,
            audience: n.audience,
            facts: n.facts,
            source: n.source,
            opening: chosen,
          })
        }
      >
        Download private brief
      </button>
      <p>
        Downloads require local operator review. No production credits used
        here.
      </p>
      <button
        onClick={() => {
          set(blank);
          setBook(undefined);
          say("Cleared this view. Downloaded files remain on your device.");
        }}
      >
        Clear review
      </button>
    </details>
  );
}
