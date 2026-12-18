import { expect, test } from "bun:test";
import { d1, openDb } from "./helpers";
import { healthRoutes } from "../src/routes/health";

test("coach aligns wake dates, includes missing days and sums multiple sessions", async () => {
  const sqlite = openDb();
  sqlite.exec(`
    INSERT INTO hrv(calendar_date, last_night_avg) VALUES ('2026-03-07', 43);
    INSERT INTO activity(activity_id, start_time_local, training_load) VALUES
      (1, '2026-03-08 17:00', 10), (2, '2026-03-08 20:00', 12), (3, '2026-03-09 13:00', 80);
  `);
  const env = { DB: d1(sqlite).db };
  const result = await healthRoutes.request("/coach?end=2026-03-08", {}, env);
  const { days } = await result.json();
  expect(days.length).toBe(60);
  expect(days[57].sleep).toBeNull();
  expect(days[58].hrv).toBe(43);
  expect(days[59]).toMatchObject({ day: "2026-03-08", load: 22, hrv: null });
  expect((await healthRoutes.request("/coach?end=bad", {}, env)).status).toBe(400);
});
