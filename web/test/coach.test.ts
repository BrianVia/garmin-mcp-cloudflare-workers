import { display, explain, parse, rulerEnd, series, summarize } from "../client/src/lib/coach";
import { expect, test } from "bun:test";
import { d1, openDb } from "./helpers";
import { healthRoutes } from "../src/routes/health";

test("coach aligns wake dates, includes missing days and sums multiple sessions", async () => {
  const sqlite = openDb();
  sqlite.exec(`
    INSERT INTO sleep(calendar_date, raw_json) VALUES
      ('2026-03-08', '{"dailySleepDTO":{"sleepScores":{"overall":{"value":84}}}}'),
      ('2026-03-07', 'invalid');
    INSERT INTO hrv(calendar_date, last_night_avg) VALUES ('2026-03-07', 43);
    INSERT INTO activity(activity_id, start_time_local, training_load) VALUES
      (1, '2026-03-08 17:00', 10), (2, '2026-03-08 20:00', 12), (3, '2026-03-09 13:00', 80);
  `);
  const env = { DB: d1(sqlite).db };
  const result = await healthRoutes.request("/coach?end=2026-03-08", {}, env);
  const { days } = await result.json();
  expect(days.length).toBe(90);
  expect(days[87].sleep).toBeNull();
  expect(days[88].sleepScore).toBeNull();
  expect(days[88].hrv).toBe(43);
  expect(days[89]).toMatchObject({ day: "2026-03-08", load: 22, hrv: null, sleepScore: 84 });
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

test("a continuous drag keeps all fourteen targets fixed, including the oldest", () => {
  const today = "2026-12-18";
  let end = today;
  for (let n = 18; n >= 5; n--) {
    end = rulerEnd(end, "2026-12-" + String(n).padStart(2, "0"), today);
    expect(end).toBe(today);
  }
  expect(rulerEnd(end, "2026-12-04", today)).toBe("2026-12-10");
  expect(rulerEnd("2026-12-10", "2026-12-17", today)).toBe(today);
});
