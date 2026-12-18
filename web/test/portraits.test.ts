import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { testEnv } from "./helpers";
import { parseGmt } from "../client/src/lib/format";
import { traits, type Day } from "../client/src/lib/bloom";

test("portraits align wake dates, pending nights and local seven-day loads", async () => {
  const { env, sqlite } = await testEnv();
  sqlite.exec(`
    INSERT INTO daily_summary (calendar_date) VALUES ('2026-03-08'), ('2026-03-09'), ('2026-03-10');
    INSERT INTO sleep (calendar_date, sleep_time_seconds) VALUES ('2026-03-08', 27000);
    INSERT INTO hrv (calendar_date, last_night_avg) VALUES ('2026-03-09', 63);
    INSERT INTO activity (activity_id, start_time_local, training_load) VALUES
      (1, '2026-03-02 23:59:00', 50), (2, '2026-03-03T00:00:00', 61),
      (3, '2026-03-09 17:00:00', 72), (4, '2026-03-10 00:00:00', 90);
  `);
  const request = (end: string) => healthRoutes.request("/portraits?end=" + end, {}, env);
  expect((await request("2026-02-30")).status).toBe(400);
  expect(await (await request("2026-03-09")).json()).toMatchObject([
    { date: "2026-03-08", sleep: 27000, hrv: null, load: 111 },
    { date: "2026-03-09", sleep: null, hrv: 63, load: 133 },
  ]);
});

test("sleep stages share one time axis with UTC heart samples", () => {
  const at = Date.UTC(2026, 11, 18, 5);
  expect(parseGmt("2026-12-18 05:00:00")).toBe(at);
  expect(parseGmt("2026-12-18T05:00:00.000Z")).toBe(at);
  expect(parseGmt("2026-12-18T00:00:00-05:00")).toBe(at);
});

test("portrait parameters preserve zero readings and use neutral missing values", () => {
  const day = { date: "2026-12-18", stress: 0, battery: 0 } as Day;
  expect(traits(day)).toMatchObject({ stress: 0, energy: 0, calm: .5, fluid: .5 });
  expect(traits({ ...day, battery: null }).energy).toBe(.5);
  expect(traits({ ...day, date: "2026-12-17" }).seed).not.toBe(traits(day).seed);
  expect(traits({ ...day, sleep: 28000, deep: 6000, rem: 6200, quality: "POSITIVE_LONG_AND_DEEP" }).calm).toBeGreaterThan(.5);
});
