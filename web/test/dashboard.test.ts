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

test("overview rings use Garmin factors for the selected day, including zero and missing readings", async () => {
  const db = openDb();
  db.exec(`INSERT INTO training_readiness(calendar_date, sleep_history_factor_percent,
    hrv_factor_percent, stress_history_factor_percent, acwr_factor_percent)
    VALUES ('2026-03-09', 0, 74, NULL, 65), ('2026-03-10', 90, 90, 90, 90)`);
  const response = await healthRoutes.request("/dashboard?end=2026-03-09", {}, { DB: d1(db).db });
  const { training } = await response.json();
  expect(training).toHaveLength(1);
  expect(training[0]).toMatchObject({
    sleep_history_factor_percent: 0, hrv_factor_percent: 74,
    stress_history_factor_percent: null, acwr_factor_percent: 65,
  });
});
