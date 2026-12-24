import { afterEach, beforeEach, expect, jest, test } from "@jest/globals";
import "@testing-library/jest-dom/jest-globals";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import Commerce from "./Commerce";
import Studio from "./Studio";

jest.mock("./Overview", () => () => null);

const current = "2026-07-02T12:00:00Z";
const sample = {
  asof: current,
  status: "On hold",
  next: "Confirm the missing report",
  checks: [
    { name: "Source checked", detail: "Report received", passed: true },
    { name: "Account review", detail: "Waiting for confirmation", passed: false },
    { name: "Trial review", detail: "Not yet reviewed", passed: null },
  ],
  metrics: {
    followers: 1234, views: null, clicks: 0, orders: null, published: 3,
    settledPence: null, costPence: 0, netPence: -100,
  },
  products: [
    { id: "one", name: "Second candidate", score: 60, url: "javascript:void(0)" },
    {
      id: "two", name: "First candidate", score: 92, source: "Retail listing",
      url: "https://example.test/listing", pricePence: 1299, ratePct: 12.5,
      commissionPence: 162, status: "Research", reason: "Demonstrable benefit",
      briefs: Array.from({ length: 4 }, (_, i) => ({
        title: `Creative ${i + 1}`, hook: "Show the before", demo: "Show the after",
        status: "Draft",
      })),
    },
  ],
};

let container: HTMLDivElement;
let root: Root;
const originalFetch = globalThis.fetch;

beforeEach(() => {
  jest.spyOn(Date, "now").mockReturnValue(Date.parse(current) + 60_000);
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
  jest.restoreAllMocks();
});

function render(node: ReactNode) {
  act(() => root.render(node));
}

function figure(label: string) {
  return Array.from(container.querySelectorAll("dt"))
    .find((dt) => dt.textContent === label)?.nextElementSibling;
}

test("distinguishes reported zero, unknown data, projections, and readiness checks", () => {
  render(<Commerce snapshot={sample} />);
  expect(container).toHaveTextContent("Verified");
  expect(container).toHaveTextContent("Hold · Not passed");
  expect(container).toHaveTextContent("Not verified");
  expect(container).toHaveTextContent("Next action: Confirm the missing report");
  expect(container.querySelector("time")).toHaveTextContent("13:00 UK time");
  expect(figure("TikTok followers")).toHaveTextContent("1,234");
  expect(figure("Clicks")).toHaveTextContent(/^0$/);
  expect(figure("Orders")).toHaveTextContent("Not reported");
  expect(figure("Trial posts published")).toHaveTextContent("3");
  expect(figure("Settled commission")).toHaveTextContent("Not reported");
  expect(figure("Trial costs")).toHaveTextContent("£0.00");
  expect(figure("Net")).toHaveTextContent("-£1.00");
  expect(figure("Projected unit commission")).toHaveTextContent("£1.62");
});

test("ranks candidates and renders four independent native disclosures", () => {
  render(<Commerce snapshot={sample} />);
  const articles = Array.from(container.querySelectorAll("article"));
  expect(articles.map((article) => article.querySelector("h3")?.textContent))
    .toEqual(["First candidate", "Second candidate"]);
  expect(articles[0]).toHaveTextContent("Research priority: 92/100");
  expect(articles[0].querySelector("a")).toHaveAttribute("href", "https://example.test/listing");
  expect(articles[0].querySelector("a")).toHaveAttribute("rel", "noopener noreferrer");
  expect(articles[1].querySelector("a")).toBeNull();
  expect(articles[1]).toHaveTextContent("Source link unavailable");
  const briefs = articles[0].querySelectorAll("details");
  expect(briefs).toHaveLength(4);
  briefs[0].querySelector("summary")?.click();
  expect(briefs[0].open).toBe(true);
  expect(briefs[1].open).toBe(false);
  expect(briefs[0]).toHaveTextContent("Demo: Show the after");
});

test.each([
  "//example.test/listing", "http://example.test/listing",
  "https://retail.test@example.test/listing", "https://example.test\\@retail.test",
  "data:text/plain,listing", "https:example.test",
])("does not make unsafe or non-HTTPS source URLs clickable (%s)", (url) => {
  render(<Commerce snapshot={{ ...sample, products: [{ name: "Candidate", url }] }} />);
  expect(container.querySelector("a")).toBeNull();
  expect(container).toHaveTextContent("Source link unavailable");
});

test("handles missing and old snapshots without inferring readiness or earnings", () => {
  render(<Commerce snapshot={undefined} />);
  expect(container).toHaveTextContent("Commerce snapshot unavailable");
  expect(container.querySelector("dl")).toBeNull();
  render(<Commerce snapshot={{ asof: "invalid", metrics: [], checks: [null], products: [{}] }} />);
  expect(container).toHaveTextContent("Commerce snapshot freshness is unknown");
  expect(container).toHaveTextContent("No readiness checks reported");
  expect(figure("Settled commission")).toHaveTextContent("Not reported");
  expect(figure("Projected unit commission")).toHaveTextContent("Not reported");
  render(<Commerce snapshot={{ ...sample, asof: "2026-07-01T12:01:00Z" }} />);
  expect(container).toHaveTextContent("at least 24 hours old");
  expect(figure("Clicks")).toHaveTextContent(/^0$/);
});

test("keeps Commerce behind Studio sign-in and opens it from Overview and navigation", async () => {
  const fetchMock = jest.fn<typeof fetch>().mockResolvedValue({
    ok: true,
    json: async () => ({
      snapshot: { videos: [], commerce: sample }, settings: {},
      seen: current, jobs: [], events: [], history: [],
    }),
  } as Response);
  globalThis.fetch = fetchMock;
  render(<Studio signed={false} google={false} />);
  expect(container.querySelector("nav")).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();

  jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  await act(async () => root.render(<Studio signed google={false} />));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith("/api/studio", { cache: "no-store" });
  const tabs = Array.from(container.querySelectorAll("nav button"));
  expect(tabs.map((button) => button.textContent))
    .toEqual(["Overview", "Videos", "Production", "Analytics", "Settings", "Commerce"]);
  const shortcut = container.querySelector<HTMLButtonElement>(".commerce-shortcut button");
  act(() => shortcut?.click());
  expect(tabs[5]).toHaveAttribute("aria-pressed", "true");
  expect(container).toHaveTextContent("Commerce readiness");
  act(() => (tabs[0] as HTMLButtonElement).click());
  expect(container).not.toHaveTextContent("Commerce readiness");
  act(() => (tabs[5] as HTMLButtonElement).click());
  expect(container).toHaveTextContent("Commerce readiness");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
