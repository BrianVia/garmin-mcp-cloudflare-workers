import { expect, test } from "bun:test";
import { readings, type DashboardData } from "../client/src/lib/flight";

test("caution lights use only the selected day, with no carry-forward for missing readings", () => {
  const calendar_date = "2026-11-01";
  const data = {
    daily: [{ calendar_date, training_status: "OVERREACHING", average_stress_level: 78 }],
    hrv: [{ calendar_date, last_night: 48, baseline_low: 50 }],
    sleep: [{ calendar_date, sleep_hours: 6.5 }],
    training: [{ calendar_date, score: 56 }, { calendar_date: "2026-10-31", score: 70 }],
    body_battery: [],
  } as unknown as DashboardData;
  const result = readings(data, calendar_date);
  expect(result.alerts.map(a => a.path)).toEqual(["/heart-rate", "/sleep", "/stress", "/training"]);
  expect(result.delta).toBe(-14);
  expect(readings(data, "2026-11-02").alerts).toEqual([]);
});
