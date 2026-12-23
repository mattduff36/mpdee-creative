import { test, expect } from "@jest/globals";
import { performanceOf } from "./Overview";
import type { Snapshot, Video } from "./Studio";
const stats = (videos: Partial<Video>[], extra?: Snapshot["extra"]) =>
  performanceOf({
    videos: videos.map((v, i) => ({
      visibility: "public",
      video: String(i),
      ...v,
    })),
    extra,
  } as Snapshot);
test("public leaders, ties, deltas and weighted reports", () => {
  const x = stats(
    [
      {
        publicViews: 4,
        views: 2,
        averageViewPercentage: 80,
        impressions: 10,
        ctr: 10,
      },
      {
        publicViews: 4,
        views: 6,
        averageViewPercentage: 40,
        impressions: 90,
        ctr: 2,
      },
      { publicViews: 1 },
      { publicViews: 999, visibility: "private" },
    ],
    { day: { 0: 0, 1: 2, 2: 1 }, week: { 0: 3, 1: 4, 2: 1 } },
  );
  expect(x).toMatchObject({
    views: 9,
    avg: 3,
    above: 2,
    fastest: 2,
    today: 3,
    growth: 8,
    watched: 50,
    ctr: 2.8,
  });
  expect(x.leaders).toHaveLength(2);
  expect(x.rising[0].video).toBe("1");
});
test("incomplete history and unavailable figures are not zeros", () => {
  const x = stats([{ publicViews: null }, { publicViews: 0 }], {
    day: { 1: 0 },
  });
  expect(x.avg).toBeUndefined();
  expect(x.today).toBeUndefined();
  expect(x.leaders).toHaveLength(0);
  expect(stats([]).avg).toBeUndefined();
  expect(stats([{ publicViews: 0 }]).avg).toBe(0);
});
import { accounting } from "./Overview";
test("production charges, rate, explicit zeros and pending revenue", () => {
  const a = {
    minutes: 100,
    chargesGBP: 1.25,
    watchHours: 5,
    sources: {},
    episodes: {},
    buffer: "ok",
    revenueStatus: "pending",
  };
  expect(accounting(a, { rateGBP: 0.025 })).toMatchObject({
    cost: 3.75,
    cash: undefined,
    eligible: 5,
  });
  expect(
    accounting({ ...a, revenueGBP: 7 }, { costGBP: 0, eligibleHours: 0 }),
  ).toMatchObject({ cash: 7, eligible: 0 });
  expect(accounting(undefined, {}).cost).toBeUndefined();
});
