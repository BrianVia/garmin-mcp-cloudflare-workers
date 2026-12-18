import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { testEnv } from "./helpers";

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
