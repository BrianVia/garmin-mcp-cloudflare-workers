import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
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
