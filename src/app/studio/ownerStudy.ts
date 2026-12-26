export const networks = ["youtube", "facebook", "instagram", "tiktok"] as const;
export type Row = {
  episode: string;
  network: string;
  title: string;
  status: string;
  views: number | null;
};
export const blank = {
  scope: "Account",
  finding: "Unknown",
  checked: "",
  note: "",
  income: "",
  expense: "",
  receipt: "",
  network: "youtube",
  age: "24",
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
export function direction(s: Notes) {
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
    Math.abs(diff) <= Math.max(0.05, margin)
  )
    return "No reliable winner. Keep both openings in review.";
  return (
    "Test " +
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
