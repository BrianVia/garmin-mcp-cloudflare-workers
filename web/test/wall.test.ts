import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { d1, openDb } from "./helpers";

test("wall aligns readings by wake date and includes the last earlier workout", async () => {
  const db = openDb();
  db.exec(`
    INSERT INTO daily_summary(calendar_date, body_battery_most_recent) VALUES ('2026-12-17', 0), ('2026-12-18', 79);
    INSERT INTO body_battery(calendar_date) VALUES ('2026-12-18');
    INSERT INTO hrv(calendar_date, last_night_avg) VALUES ('2026-12-17', 63);
    INSERT INTO activity(activity_id, activity_type, start_time_local) VALUES
      (1,'running','2025-01-01'), (2,'walking','2025-07-02'), (3,'walking','2026-12-18 09:49:00');
  `);
  const get = (date: string) => healthRoutes.request("/wall?date=" + date, {}, { DB: d1(db).db });
  expect((await get("2026-02-30")).status).toBe(400);
  expect(await (await get("2026-12-18")).json()).toMatchObject({
    days: [{ battery: 0, hrv: 63 }, { battery: 79, hrv: null }],
    activities: [{ id: 3 }, { id: 2 }],
  });
});

test("stress detail and wall use daily summary when Garmin sends empty aggregate fields", async () => {
  const db = openDb();
  db.exec(`
    INSERT INTO daily_summary(calendar_date, body_battery_charged, body_battery_drained, average_stress_level)
      VALUES ('2026-12-18', 55, 20, 17);
    INSERT INTO body_battery(calendar_date, drained) VALUES ('2026-12-18', 0);
    INSERT INTO stress(calendar_date) VALUES ('2026-12-18');
  `);
  const get = async (metric: string) => (await healthRoutes.request("/" + metric +
    "?start=2026-12-18&end=2026-12-18", {}, { DB: d1(db).db })).json();
  expect(await get("body-battery")).toMatchObject([{ charged: 55, drained: 0 }]);
  expect(await get("stress")).toMatchObject([{ avg_stress: 17 }]);
});
