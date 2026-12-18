import { display, explain, parse, series, summarize } from "../client/src/lib/coach";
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

test("asks about rolling weeks, readiness and private device ranges", () => {
  expect(parse("How did I sleep this week vs last?")).toEqual({ metric: "sleep", days: 7, oura: false });
  expect(parse("Am I recovered enough to run hard today?")).toEqual({ metric: "readiness", days: 1, oura: false });
  const q = parse("HRV Garmin vs Oura last 30 days");
  expect(q).toEqual({ metric: "hrv", days: 30, oura: true });
  expect(parse("What about 2 weeks?", q)?.days).toBe(14);
  expect(parse("HRV 31 days")).toBeNull();
  expect(parse("unknown")).toBeNull();
  expect(display("sleep", 479.8)).toBe("8h 0m");
});

test("compares only paired device nights and leaves missing data empty", () => {
  const q = parse("Garmin vs Oura sleep 2 days")!;
  const days = [
    { day: "1", sleep: 500 },
    { day: "2", sleep: 400 },
  ];
  expect(summarize(q, series(q, days, [{ day: "2", seconds: 21000 }]))).toEqual({
    value: 400,
    prior: 350,
    change: 50,
    count: 1,
  });
  expect(summarize(q, series(q, days, [])).change).toBeNull();
});

test("answers retain small changes and report training load as a total", () => {
  const values = [1, 2, 2].map((value, i) => ({ value, compared: 2, day: String(i), comparedDay: String(i - 3) }));
  expect(explain(parse("HRV 3 days")!, values).summary).toBe("0.3 ms lower");
  expect(explain(parse("training load 3 days")!, values).detail).toContain("totaled 5");
  expect(explain(parse("HRV 3 days")!, []).summary).toBe("No readings");
  expect(parse("today vs yesterday", parse("sleep this week")!)?.days).toBe(1);
});
