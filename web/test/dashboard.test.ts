import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { trendRoutes } from "../src/routes/trends";
import { d1, openDb } from "./helpers";

test("the selected day ends an inclusive fortnight across DST and sums only that day's activities", async () => {
  const sql = openDb();
  sql.exec(`INSERT INTO daily_summary(calendar_date) VALUES ('2026-03-01'), ('2026-03-02'), ('2026-03-15'), ('2026-03-16');
    INSERT INTO activity(activity_id, start_time_local, training_load) VALUES
    (1, '2026-03-15 08:00', 40), (2, '2026-03-15 16:00', 28), (3, '2026-03-16 08:00', 30)`);
  const get = (end: string) => healthRoutes.request("/dashboard?end=" + end, {}, { DB: d1(sql).db });
  expect((await get("2026-02-30")).status).toBe(400);
  const { daily } = await (await get("2026-03-15")).json();
  expect(daily.map(d => [d.calendar_date, d.training_load])).toEqual([["2026-03-02", null], ["2026-03-15", 68]]);
  sql.close();
});

test("trend ranges apply before aggregation and preserve the all-history default", async () => {
  const sql = openDb();
  sql.exec(`INSERT INTO daily_summary(calendar_date, resting_heart_rate) VALUES
    ('2026-01-01', 40), ('2026-01-02', 50), ('2026-01-03', 60)`);
  const get = async (query: string) => (await trendRoutes.request("/resting_hr?" + query, {}, { DB: d1(sql).db })).json();
  expect((await get("period=daily")).data).toHaveLength(3);
  expect((await get("period=month&start=2026-01-02&end=2026-01-03")).data[0].value).toBe(55);
  sql.close();
});
