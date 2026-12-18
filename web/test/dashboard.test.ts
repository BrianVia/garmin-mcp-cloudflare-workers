import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { d1, openDb } from "./helpers";

test("the dashboard window ends on the selected calendar day even across DST", async () => {
  const sqlite = openDb();
  const { db: DB } = d1(sqlite);
  const read = (end: string) => healthRoutes.request("/dashboard?end=" + end, {}, { DB });
  expect((await read("2026-02-30")).status).toBe(400);
  sqlite.exec(`
    INSERT INTO daily_summary(calendar_date) VALUES ('2026-02-23'),('2026-02-24'),('2026-03-09'),('2026-03-10');
    INSERT INTO activity(activity_id,start_time_local,training_load) VALUES
      (1,'2026-03-02',10),(2,'2026-03-03',20),(3,'2026-03-09 23:59:59',30),(4,'2026-03-10',40);
    INSERT INTO fitness_age(calendar_date,fitness_age) VALUES ('2026-03-10',35);
  `);
  const result = await (await read("2026-03-09")).json();
  expect(result.daily.map((r: any) => [r.calendar_date, r.load_7d])).toEqual([
    ["2026-02-24", null], ["2026-03-09", 50],
  ]);
  expect(result.fitness_age).toBeNull();
  sqlite.close();
});
