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
  globalThis.fetch = async (url) => {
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

test("range reads follow pagination, limit the window and preserve gaps", async () => {
  expect((await request(day + "&days=31")).status).toBe(400);
  globalThis.fetch = async (url) => {
    const { pathname, searchParams } = new URL(url);
    expect(searchParams.get("start_date")).toBe("2026-03-06");
    if (!pathname.endsWith("/sleep")) return Response.json({ data: [] });
    const more = searchParams.has("next_token");
    return Response.json({ data: [{ day: more ? day : "2026-03-06", type: "long_sleep" },
      { day: "2026-03-09", type: "long_sleep" }], next_token: more ? null : "next" });
  };
  const nights = await (await request(day + "&days=3")).json();
  expect(nights.map(n => n.day)).toEqual(["2026-03-06", day]);
});
