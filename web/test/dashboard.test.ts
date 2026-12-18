import { expect, test } from "bun:test";
import { healthRoutes } from "../src/routes/health";
import { d1, openDb } from "./helpers";

test("historical overview uses the selected wake date and a 14-day load through that day", async () => {
  const sqlite = openDb();
  sqlite.exec(`
    INSERT INTO activity (activity_id, start_time_local, training_load) VALUES
      (1, '2026-03-01', 100), (2, '2026-03-02', 10), (3, '2026-03-15 17:00:00', 30), (4, '2026-03-16', 90);
    INSERT INTO sleep_times (calendar_date, sleep_end_local) VALUES ('2026-03-15', 123);
    INSERT INTO sync_log (sync_date, status, error) VALUES ('2026-03-15','ok',null),('2026-03-16','failed','internal');
  `);
  const request = (date: string) => healthRoutes.request("/dashboard?date=" + date, {}, { DB: d1(sqlite).db });
  expect((await request("2026-02-29")).status).toBe(400);
  expect(await (await request("2026-03-15")).json()).toMatchObject({
    load: [{ calendar_date: "2026-03-02", total: 10 }, { calendar_date: "2026-03-15", total: 30 }],
    night: { sleep_end_local: 123 }, sync: { sync_date: "2026-03-15" },
  });
  sqlite.close();
});
