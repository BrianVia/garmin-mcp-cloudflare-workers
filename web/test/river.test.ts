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
