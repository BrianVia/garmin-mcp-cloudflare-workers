import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { d1, openDb } from "./helpers";
import { series, shift, validDate, value } from "../client/src/wall/data";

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


test("a swipe over DST moves one calendar day and an invalid URL returns to today", () => {
  expect(shift("2026-03-08", 1)).toBe("2026-03-09");
  expect(shift("2026-11-01", -1)).toBe("2026-10-31");
  expect(validDate("2026-02-30", "2026-03-02")).toBe("2026-03-02");
});

test("windows keep gaps, preserve zero, and exclude future and eight-day-old loads", () => {
  const workouts = ["01", "02", "08", "09"].map((day, i) => ({
    id: i, date: "2026-01-" + day + " 16:00:00", load: 2 ** i, type: "walk", name: "Walk",
    duration: null, distance: null, hr: null,
  }));
  const rows = series({ age: null, days: [{ day: "2026-01-08", stress: 0 }], activities: workouts }, "2026-01-08", 2);
  expect(rows.map(d => d.load)).toEqual([3, 6]);
  expect(rows.map(d => value(d.stress))).toEqual(["—", "0"]);
  expect(value(7 * 3600 + 3599, "sleep")).toBe("8h 0m");
});
