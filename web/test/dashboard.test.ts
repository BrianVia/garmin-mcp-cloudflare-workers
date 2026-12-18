import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { d1, openDb } from "./helpers";

test("a historical HUD excludes later readings and counts seven local days of load", async () => {
  const sqlite = openDb();
  sqlite.exec(`
    INSERT INTO daily_summary(calendar_date) VALUES ('2026-03-09'), ('2026-03-10');
    INSERT INTO intraday_heart_rate VALUES ('2026-03-09', 1, 60), ('2026-03-09', 2, 71);
    INSERT INTO activity(start_time_local, training_load) VALUES
      ('2026-03-02 20:00', 40), ('2026-03-03 00:00', 20), ('2026-03-09 23:59', 30), ('2026-03-10 00:00', 80);
  `);
  const read = (end: string) => healthRoutes.request('/dashboard?end=' + end, {}, { DB: d1(sqlite).db });
  const { daily } = await (await read("2026-03-09")).json();
  expect(daily).toHaveLength(1);
  expect(daily[0]).toMatchObject({ last_hr: 71, load_7d: 50 });
  expect((await read("2026-02-31")).status).toBe(400);
  sqlite.close();
});
