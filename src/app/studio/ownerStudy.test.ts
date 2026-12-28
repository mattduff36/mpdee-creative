import { test, expect } from "@jest/globals";
import { blank, exact, metrics, changeNote, restoreNotes, direction, money, evidence } from "./ownerStudy";
test("no winner on incomplete, sparse or duplicate readings", () => {
  const x = {
    ...blank,
    age: "72", ageB: "72", metricA: exact, metricB: exact,
    reportA: "first plays day 3", reportB: "first plays day 3",
    a: "1",
    b: "2",
    startsA: "200",
    startsB: "200",
    heldA: "150",
    heldB: "90",
  };
  expect(direction(x)).toContain("Test A");
  for (const t of [
    { a: "2" },
    { startsB: "99" },
    { heldA: "" },
    { heldB: "151" },
    { heldB: "220" },
  ])
    expect(direction({ ...x, ...t })).toContain("No reliable");
});
test("zero cost is different from missing", () => {
  const x = { ...blank, income: "12", receipt: "fixture" };
  expect(money(x)).toBe("Unreconciled");
  expect(money({ ...x, expense: "0" })).toContain("12.00");
});
test("reject foreign or incomplete evidence", () => {
  expect(() => evidence({ rows: [] })).toThrow();
});

const matched = {
  ...blank, a: "alpha", b: "beta", age: "72", ageB: "72",
  metricA: exact, metricB: exact, reportA: "A day 3", reportB: "B day 3",
  startsA: "200", heldA: "150", startsB: "200", heldB: "90",
};
test("72 h exact matched counts only", () => {
  expect(direction(matched)).toContain("72 h · Test A again · 30.0");
  expect(direction({...matched, heldA: "90", heldB: "150"})).toContain("Test B");
  for (const mismatch of [{networkB:"instagram"}, {ageB:"48"}, {reportA:""},
    {age:"Unknown",ageB:"Unknown"}, {heldB:"114%"}, {heldB:"0"}])
    expect(direction({...matched,...mismatch})).not.toContain("Test ");
  expect(direction({...matched, heldA:"5500", startsA:"10000", heldB:"5000",
    startsB:"10000"})).toContain("No reliable");
});
test("use no proxy as a count, even a replay ratio over 100 percent", () => {
  for (const metricA of metrics.filter(v=>v!==exact)) {
    const x = restoreNotes({...matched, metricA, heldA:"114%", reportA:"Replay 114%"});
    expect(x.heldA).toBe("");
    expect(x.startsA).toBe("");
    expect(direction(x)).toContain("not available");
  }
  expect(changeNote(matched,"network","facebook").heldA).toBe("");
  expect(changeNote(matched,"ageB","24").startsB).toBe("");
  expect(changeNote(matched,"a","different").heldB).toBe("90");
});
test("prior reviews remain readable and excluded until verified", () => {
  const old: Record<string,string> = {...matched};
  for (const k of ["networkB","ageB","metricA","metricB","reportA","reportB","legacy"]) delete old[k];
  const x=restoreNotes(old);
  expect(JSON.parse(x.legacy).A).toEqual(["alpha","200","150"]);
  expect(x.heldA).toBe("");
  expect(direction(x)).toContain("not available");
  expect(restoreNotes(JSON.parse(JSON.stringify(x)))).toEqual(x);
  expect(()=>restoreNotes({...matched,metricA:"guess"})).toThrow();
});
