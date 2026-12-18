import { afterAll, expect, mock, test } from "bun:test";
import { timingSafeEqual } from "node:crypto";
import { ouraRoutes } from "../src/routes/oura";

const original = globalThis.fetch;
Object.assign(crypto.subtle, { timingSafeEqual });
afterAll(() => {
  globalThis.fetch = original;
  Reflect.deleteProperty(crypto.subtle, "timingSafeEqual");
});

const day = "2026-03-08";
const owner = mock(async () => "fixture");
const env = { MCP_BEARER: "m", OURA_TOKENS: { getByName: () => ({ getAccessToken: owner }) } };
const request = (date = day, auth = "Bearer m") =>
  ouraRoutes.request("/?date=" + date, { headers: { Authorization: auth } }, env);

test("rejects unauthenticated reads and invalid dates before accessing OAuth", async () => {
  for (const auth of ["", "Bearer x"]) {
    const res = await request(day, auth);
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toContain("no-store");
  }
  expect((await request("2026-02-30")).status).toBe(400);
  expect(owner).not.toHaveBeenCalled();
});

test("matches the wake date, excludes naps and returns only comparison fields", async () => {
  globalThis.fetch = async (url, init) => {
    // workerd throws on redirect: "error" ("does not make sense at the edge"), so mocks must reject it too.
    if (init?.redirect !== "manual") throw new TypeError("Invalid redirect value");
    const path = new URL(url).pathname;
    const data = path.endsWith("/sleep") ? [
      { day, type: "nap", total_sleep_duration: 9999 },
      { day, type: "long_sleep", total_sleep_duration: 100 },
      { day, type: "long_sleep", total_sleep_duration: 1234, average_hrv: 61, lowest_heart_rate: 51, id: "private" },
      { day: "2026-03-09", type: "long_sleep", total_sleep_duration: 9999 },
    ] : [{ day, score: path.endsWith("/daily_readiness") ? 82 : 88, temperature_deviation: 0 }];
    return Response.json({ data });
  };
  const res = await request();
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(await res.json()).toEqual({
    day, readiness: 82, temperature: 0, score: 88, seconds: 1234,
    deep: null, rem: null, light: null, awake: null, hrv: 61, resting: 51,
  });
});

test("distinguishes missing records from upstream errors without leaking details", async () => {
  globalThis.fetch = async () => Response.json({ data: [] });
  expect(await (await request()).json()).toBeNull();
  globalThis.fetch = async () => new Response("private", { status: 429 });
  const res = await request();
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ error: "Oura unavailable" });
});

test("treats an upstream redirect as unavailable", async () => {
  globalThis.fetch = async () => new Response(null, { status: 302, headers: { Location: "https://example.com" } });
  expect((await request()).status).toBe(503);
});
