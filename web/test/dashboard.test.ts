import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { d1, openDb } from "./helpers";

test("historical overview and drills end on the chosen day across the DST boundary", async () => {
  const db = openDb();
  db.exec(`
    INSERT INTO daily_summary(calendar_date) VALUES ('2026-02-23'), ('2026-02-24'), ('2026-03-09'), ('2026-03-10');
    INSERT INTO activity(activity_id, start_time_local, training_load) VALUES
      (1,'2026-03-02',20), (2,'2026-03-03',25), (3,'2026-03-03',42), (4,'2026-03-10',999);
    INSERT INTO fitness_age(calendar_date, fitness_age) VALUES ('2026-03-01',31), ('2026-03-10',32);
  `);
  const get = (path: string) => healthRoutes.request(path, {}, { DB: d1(db).db });
  const data = await (await get("/dashboard?end=2026-03-09")).json();
  expect(data.daily.map(d => d.calendar_date)).toEqual(["2026-02-24", "2026-03-09"]);
  expect(data.fitness_age.fitness_age).toBe(31);
  expect(data.load).toEqual([{ calendar_date: "2026-03-03", load: 67 }]);
  expect(await (await get("/daily?end=2026-03-09&days=14")).json()).toHaveLength(2);
  expect((await get("/dashboard?end=invalid")).status).toBe(400);
});
