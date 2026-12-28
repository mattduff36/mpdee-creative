export const networks = ["youtube", "facebook", "instagram", "tiktok"] as const;
export type Row = {
  episode: string;
  network: string;
  title: string;
  status: string;
  views: number | null;
};
export const exact = "Exact starts and 3s counts";
export const metrics = [
  "Not available",
  "Processing",
  "Public views",
  "Stayed to watch / engaged views",
  "Retention ratio or replay data",
  "Other or uncertain",
  exact,
] as const;
export const ages = ["Unknown", "24", "48", "72"] as const;
const extra = {
  networkB: "youtube", ageB: "Unknown",
  metricA: metrics[0] as string, metricB: metrics[0] as string,
  reportA: "", reportB: "", legacy: "",
};
export const blank = {
  ...extra,
  scope: "Account",
  finding: "Unknown",
  checked: "",
  note: "",
  income: "",
  expense: "",
  receipt: "",
  network: "youtube",
  age: "Unknown",
  a: "",
  b: "",
  startsA: "",
  startsB: "",
  heldA: "",
  heldB: "",
  title: "",
  audience: "",
  facts: "",
  source: "",
  hookA: "",
  hookB: "",
  pick: "A",
};
export type Notes = typeof blank;
export function evidence(x: unknown) {
  const a = x as {
    channel: string;
    rows: Row[];
    audit: string;
    native: string;
    generated: string;
  };
  if (
    a?.channel !== "UC164fBTC5cPGU3bjyEcFbPA" ||
    !Array.isArray(a.rows) ||
    a.rows.length !== 40 ||
    [a.audit, a.native, a.generated].some(
      (v) => typeof v !== "string" || v.length > 800,
    ) ||
    !Number.isFinite(Date.parse(a.generated))
  )
    throw Error();
  const seen = new Set<string>();
  for (const r of a.rows) {
    const key = r.episode + "/" + r.network;
    if (
      typeof r.episode !== "string" ||
      !/^(1[1-9]|20)$/.test(r.episode) ||
      !networks.some((n) => n === r.network) ||
      seen.has(key) ||
      [r.title, r.status].some(
        (v) => typeof v !== "string" || v.length > 250,
      ) ||
      !(r.views === null || (Number.isSafeInteger(r.views) && r.views >= 0))
    )
      throw Error();
    seen.add(key);
  }
  return a;
}
function allowed(options: readonly string[], value: string) {
  return options.includes(value);
}
export function restoreNotes(raw: unknown): Notes {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error();
  const fields = raw as Record<string, unknown>;
  const old = Object.keys(extra).every((key) => !(key in fields));
  const n = { ...blank };
  for (const key of Object.keys(blank) as (keyof Notes)[]) {
    if (old && key in extra) continue;
    const value = fields[key];
    if (typeof value !== "string" || value.length > (key === "legacy" ? 14000 : 500))
      throw Error();
    n[key] = value;
  }
  if (old) {
    n.networkB = n.network;
    n.ageB = n.age;
    n.legacy = JSON.stringify({
      platform: n.network, hours: n.age,
      A: [n.a, n.startsA, n.heldA], B: [n.b, n.startsB, n.heldB],
    });
    n.startsA = n.startsB = n.heldA = n.heldB = "";
  }
  if (![n.network,n.networkB].every(v => allowed(networks,v)) ||
      ![n.age,n.ageB].every(v => allowed(ages,v)) ||
      ![n.metricA,n.metricB].every(v => allowed(metrics,v))) throw Error();
  if (n.metricA !== exact) n.startsA = n.heldA = "";
  if (n.metricB !== exact) n.startsB = n.heldB = "";
  return n;
}
export function changeNote(n: Notes, key: keyof Notes, value: string): Notes {
  const next = { ...n, [key]: value };
  if (value === n[key]) return next;
  if (["a","age","network","metricA","reportA"].includes(key))
    next.startsA = next.heldA = "";
  if (["b","ageB","networkB","metricB","reportB"].includes(key))
    next.startsB = next.heldB = "";
  return next;
}
export function direction(s: Notes) {
  if (s.metricA !== exact || s.metricB !== exact)
    return "Exact three-second comparison not available. Leave missing counts blank.";
  if (!allowed(networks,s.network) || s.network !== s.networkB ||
      !allowed(ages,s.age) || s.age === "Unknown" || s.age !== s.ageB)
    return "No comparison. Match the platform and hours covered for both openings.";
  if (!s.reportA.trim() || !s.reportB.trim())
    return "Identify both reports before comparing.";
  if ([s.startsA,s.startsB,s.heldA,s.heldB].some(v => !v.trim()))
    return "No reliable winner. Exact counts incomplete. Missing data is not zero.";
  const data = [s.startsA, s.startsB, s.heldA, s.heldB];
  const [a, b, x, y] = data.map(Number);
  if (
    !s.a.trim() ||
    !s.b.trim() ||
    s.a.trim() === s.b.trim() ||
    !data.every((v) => /^\d{1,8}$/.test(v)) ||
    x > a ||
    y > b ||
    Math.min(a, b) < 100
  )
    return "No reliable winner. Require distinct IDs and at least 100 starts each.";
  const diff = x / a - y / b;
  const margin =
    1.96 * Math.sqrt(((x / a) * (1 - x / a)) / a + ((y / b) * (1 - y / b)) / b);
  if (
    Math.min(x, y, a - x, b - y) < 5 ||
    Math.abs(diff) <= Math.max(0.05, margin) + Number.EPSILON
  )
    return "No reliable winner. Keep both openings in review.";
  return (
    s.network + " · " + s.age + " h · Test " +
    (diff > 0 ? "A" : "B") +
    " again · " +
    (Math.abs(diff) * 100).toFixed(1) +
    " percentage point lead. Directional only."
  );
}
export function money(s: Notes) {
  if (
    !s.receipt.trim() ||
    ![s.income, s.expense].every((v) => /^\d{1,7}(\.\d{1,2})?$/.test(v))
  )
    return "Unreconciled";
  return (
    "Recorded net £" +
    (
      (Math.round(+s.income * 100) - Math.round(+s.expense * 100)) /
      100
    ).toFixed(2)
  );
}
