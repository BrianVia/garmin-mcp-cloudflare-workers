import { expect, test } from "bun:test";
import { display, readings } from "../client/src/lib/signals";

test("gaps stay on their own dates and baselines exclude today and missing days", () => {
  const data = {
    daily: [], training: [], fitness_age: null, body_battery: [], sleep: [],
    hrv: ["01", "02", "08", "09"].map((day, i) => ({
      calendar_date: "2026-03-" + day, last_night: [100, 40, null, 60][i]!,
      last_night_avg: 50, status: "", baseline_low: null, baseline_upper: null,
    })),
  };
  const { planets } = readings(data, "2026-03-09");
  expect(planets[1]).toMatchObject({ value: 60, mean: 45, count: 2 });
  expect(readings(data, "2026-03-10").planets[1]?.value).toBeNull();
  expect(display(7.999, "h")).toBe("8h 0m");
});
