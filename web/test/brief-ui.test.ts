import { expect, test } from "bun:test";
import { change, greeting, offset, readings, type DashboardData } from "../client/src/lib/brief";
import { formatMinutes, utc } from "../client/src/lib/format";

test("keep missing readings distinct from zero and exclude future or expired workouts", () => {
  const day = "2026-03-08";
  const data = {
    daily: [{ calendar_date: day, average_stress_level: 0, body_battery_most_recent: 37 }],
    training: [{ calendar_date: offset(day, -1), score: 88 }],
    sleep: [{ calendar_date: day, sleep_time_seconds: 27_120 }],
    hrv: [], body_battery: [],
    training_load: [-7,-6,0,1].map(i => ({ calendar_date: offset(day,i), load: 5.3 })),
  } as DashboardData;
  const r = readings(data, day);
  expect(r.load).toBe(11);
  expect(r.stress).toBe(0);
  expect(r.energy).toBe(37);
  expect(r.training).toBeUndefined();
  expect(formatMinutes(r.sleepMin)).toBe("7h 32m");
  expect(greeting(r.training?.score)).toBe("Hello,");
  expect(change(86, undefined)).toBe("");
  expect(change(86, 87)).toBe("down 1 point since yesterday");
});

test("UTC sleep stages and rounded hours work across midnight", () => {
  expect(utc("2026-12-18 05:00:00")).toBe(utc("2026-12-18T00:00:00-05:00"));
  expect(utc("2026-12-18T05:00:00Z")).toBe(utc("2026-12-18 05:00:00"));
  expect(formatMinutes(119.7)).toBe("2h 0m");
});
