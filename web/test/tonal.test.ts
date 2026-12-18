import { afterAll, expect, mock, test } from "bun:test";
import { timingSafeEqual } from "node:crypto";
import { tonalRoutes } from "../src/routes/tonal";

Object.assign(crypto.subtle, { timingSafeEqual });
afterAll(() => Reflect.deleteProperty(crypto.subtle, "timingSafeEqual"));

const responses: Record<string, unknown> = {
  "/users/u/muscle-readiness/current": { Chest: 62, Quads: 100 },
  "/users/u/strength-scores/current": [
    { strengthBodyRegion: "Upper Body", score: 988.4, familyActivity: [{ strengthFamily: "Chest", score: 1001.9, id: "private" }] },
    { strengthBodyRegion: "Overall", score: 797 },
  ],
  "/users/u/activity-summaries": [
    { name: "Old", timestamp: "2026-11-04T10:49:19Z", duration: 2819, totalVolume: 15208, totalReps: 152, targetArea: "FULL BODY" },
    { name: "Free Lift", timestamp: "2026-11-24T02:33:27Z", duration: 2007, totalVolume: 11235, totalReps: 150, targetArea: "", userId: "private" },
  ],
};
let api = mock(async (path: string) => responses[path]);
const env = { MCP_BEARER: "m", TONAL_SESSION: { getByName: () => ({ getUserId: async () => "u", api: (p: string) => api(p) }) } };
const request = (auth = "Bearer m") => tonalRoutes.request("/", { headers: { Authorization: auth } }, env);

test("rejects unauthenticated reads before touching Tonal", async () => {
  for (const auth of ["", "Bearer x"]) {
    const res = await request(auth);
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toContain("no-store");
  }
  expect(api).not.toHaveBeenCalled();
});

test("returns readiness, rounded strength and newest workouts without private fields", async () => {
  const res = await request();
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(await res.json()).toEqual({
    readiness: { Chest: 62, Quads: 100 },
    strength: { overall: 797, upper: 988, lower: null, core: null, muscles: { Chest: 1002 } },
    recent: [
      { name: "Free Lift", at: "2026-11-24T02:33:27Z", minutes: 33, volume: 11235, reps: 150, target: null },
      { name: "Old", at: "2026-11-04T10:49:19Z", minutes: 47, volume: 15208, reps: 152, target: "FULL BODY" },
    ],
  });
});

test("hides upstream errors", async () => {
  api = mock(async () => { throw new Error("Tonal API failed: HTTP 500 — secret body"); });
  const res = await request();
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ error: "Tonal unavailable" });
});
