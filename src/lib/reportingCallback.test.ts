/** @jest-environment node */
import { test, expect, jest } from "@jest/globals";
jest.mock("@/lib/studio", () => ({
  session: jest.fn(),
  deny: () => new Response(null, { status: 403 }),
}));
const { reportingCallback } = jest.requireActual<
  typeof import("./reportingCallback")
>("./reportingCallback");
const { session } =
  jest.requireMock<typeof import("@/lib/studio")>("@/lib/studio");
const get = (state: string) =>
  new Request(
    "https://mpdee-creative.co.uk/api/studio/meta/callback?code=test&next=https://example.com&state=" +
      state,
  );
test("callback requires owner and fixed destination", async () => {
  const state = "s".repeat(43);
  expect((await reportingCallback(get(state), "meta")).status).toBe(403);
  jest
    .mocked(session)
    .mockResolvedValue({} as NonNullable<Awaited<ReturnType<typeof session>>>);
  expect((await reportingCallback(get("invalid"), "tiktok")).status).toBe(403);
  for (const k of ["meta", "tiktok", "buffer"] as const) {
    const r = await reportingCallback(get(state), k);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe(
      "http://127.0.0.1:47139/" + k + "?code=test&state=" + state,
    );
    expect(r.headers.get("cache-control")).toContain("no-store");
  }
});
