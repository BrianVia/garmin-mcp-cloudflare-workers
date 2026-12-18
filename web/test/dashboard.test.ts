import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { d1, openDb } from "./helpers";

test("dashboard uses the selected calendar day across DST and includes enough load for rolling weeks", async () => {
  const sqlite = openDb();
  sqlite.exec(`
    INSERT INTO daily_summary(calendar_date) VALUES ('2026-03-01'), ('2026-03-02'), ('2026-03-15'), ('2026-03-16');
    INSERT INTO hrv(calendar_date,last_night_avg) VALUES ('2026-03-15',46);
    INSERT INTO activity(activity_id,start_time_local,training_load) VALUES
      (1,'2026-02-24',12), (2,'2026-03-15 09:00',32), (3,'2026-03-15 14:00',12), (4,'2026-03-16',13);
  `);
  const request = (date: string) => healthRoutes.request("/dashboard?end=" + date, {}, { DB: d1(sqlite).db });
  const res = await request("2026-03-15");
  const data = await res.json() as any;
  expect(data.daily.map((d: any) => d.calendar_date)).toEqual(["2026-03-02","2026-03-15"]);
  expect(data.hrv[0].last_night).toBe(46);
  expect(data.training_load.map((d: any) => d.load)).toEqual([12,44]);
  expect((await request("2026-02-30")).status).toBe(400);
  sqlite.close();
});
