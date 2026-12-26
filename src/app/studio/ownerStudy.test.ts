import { test, expect } from "@jest/globals";
import { blank, direction, money, evidence } from "./ownerStudy";
test("no winner on incomplete, sparse or duplicate readings", () => {
  const x = {
    ...blank,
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
