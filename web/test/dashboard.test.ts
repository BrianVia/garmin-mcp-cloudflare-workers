import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { d1, openDb } from "./helpers";

test("dashboard follows the wake date across DST and only counts the preceding week of load", async () => {
  const sqlite = openDb();
  const env = { DB: d1(sqlite).db };
  sqlite.exec(`
    INSERT INTO daily_summary (calendar_date) VALUES ('2026-03-09'), ('2026-03-10');
    INSERT INTO activity (activity_id, start_time_local, training_load)
      VALUES (1, '2026-03-02', 8), (2, '2026-03-03', 10), (3, '2026-03-09 23:15', 17), (4, '2026-03-10', 20);
    INSERT INTO hrv (calendar_date, last_night_avg) VALUES ('2026-02-23', 60), ('2026-02-24', 55);
  `);
  const read = (date: string) => healthRoutes.request("/dashboard?date=" + date, {}, env);
  expect((await read("2026-02-30")).status).toBe(400);
  const result = await (await read("2026-03-09")).json();
  expect(result.daily.map((d: any) => d.load_7d)).toEqual([27]);
  expect(result.hrv.map((h: any) => h.last_night)).toEqual([55]);
  sqlite.close();
});
