import { dateKey, day, eastern, historySeries, hour, nights, reading } from "../client/src/lib/river";
import { expect, test } from "bun:test";
import { healthRoutes, localDate } from "../src/routes/health";
import { d1, openDb } from "./helpers";

test("river keeps missing nights null and includes next-day stages across midnight", async () => {
  const db = openDb();
  const get = (path: string) => healthRoutes.request("/river" + path, {}, { DB: d1(db).db });
  db.query("INSERT INTO daily_summary(calendar_date, body_battery_most_recent) VALUES (?, 70)").run(localDate());
  expect(await (await get("")).json()).toMatchObject([{ battery: 70, sleep: null }]);
  expect((await get("/2026-02-30")).status).toBe(400);
  db.exec(`INSERT INTO sleep_levels VALUES ('2026-01-02','2026-01-02T04:00:00.0','2026-01-02T05:00:00.0',0);
    INSERT INTO intraday_stress VALUES ('2026-01-01',1,0),('2026-01-01',2,-1),('2025-12-01',3,20);`);
  expect(await (await get("/2026-01-01")).json()).toMatchObject({
    sleep: [[Date.parse("2026-01-02T04:00Z"), 0, Date.parse("2026-01-02T05:00Z")]],
    stress: [[1, 0]],
  });
});

test("Eastern wall time and wake days survive daylight saving changes", () => {
  expect(eastern("2026-07-04 09:30:00")).toBe(Date.parse("2026-07-04T13:30Z"));
  expect(eastern("2026-12-18 09:30:00")).toBe(Date.parse("2026-12-18T14:30Z"));
  expect(eastern("2026-03-09") - eastern("2026-03-08")).toBe(23 * hour);
  expect(dateKey(Date.parse("2026-12-18T04:30Z"))).toBe("2026-12-17");
});

test("cursor stops at gaps and groups stages into nights", () => {
  const levels = [
    [0, 0, hour],
    [hour, 2, 2 * hour],
    [day, 1, day + hour],
  ];
  expect(reading(levels, hour, "sleep")).toBe("REM");
  expect(reading(levels, 2 * hour, "sleep")).toBeUndefined();
  expect(reading([[0, 73]], hour, "heart")).toBeUndefined();
  expect(nights(levels)).toEqual([
    { start: 0, end: 2 * hour },
    { start: day, end: day + hour },
  ]);
});

test("trailing load sums multiple workouts and excludes the eighth day", () => {
  const activities = ["08", "08", "02", "01"].map((d) => ({ date: "2026-01-" + d, training_load: 2 }));
  const { dates } = historySeries([{ date: "2026-01-08" }], activities, Date.parse("2026-01-09"));
  expect(dates.get("2026-01-08")?.load).toBe(6);
});
