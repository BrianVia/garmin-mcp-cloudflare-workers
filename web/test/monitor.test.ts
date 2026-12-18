import { expect, test } from "bun:test";
import { alerts, dayWindow, timeET, trace, stageTime, validDay } from "../client/src/lib/monitor";

test("replay covers the Eastern calendar day across both clock changes", () => {
  for (const [day, hours] of [["2026-03-08", 23], ["2026-11-01", 25]] as const) {
    const { start, end, duration } = dayWindow(day);
    expect(duration).toBe(hours * 3600000);
    expect(timeET(start)).toBe("00:00");
    expect(timeET(end - 1)).toBe("23:59");
  }
});

test("the monitor never invents readings through missing samples or beyond a partial day", () => {
  const p = trace([0, 5, 90].map(m => ({ timestamp_gmt: m * 60000, value: 60 + m })), 0, 86400000);
  expect(p.segments).toHaveLength(2);
  expect(p.at(2 * 60000)?.value).toBe(60);
  expect(p.at(4 * 60000)?.value).toBe(65);
  expect(p.at(10 * 60000)).toBeNull();
  expect(p.at(91 * 60000)).toBeNull();
});

test("daily thresholds only flag readings crossing their stated boundaries", () => {
  expect(alerts().some(a => a.active)).toBeFalse();
  expect(alerts(25, 21, 50, "BALANCED").some(a => a.active)).toBeFalse();
  expect(alerts(24, 20, 51, "LOW").every(a => a.active)).toBeTrue();
});

test("sleep stages use the same instant with an implicit or explicit UTC offset", () => {
  const midnight = stageTime("2026-12-18 05:00:00");
  expect(midnight).toBe(stageTime("2026-12-18T05:00:00Z"));
  expect(midnight).toBe(stageTime("2026-12-18T00:00:00-05:00"));
  expect(timeET(midnight)).toBe("00:00");
  expect(validDay("2026-02-29")).toBeFalse();
});
