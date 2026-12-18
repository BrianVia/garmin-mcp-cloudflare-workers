import { test, expect } from "bun:test";
import { commandUrl, suggestions } from "../client/src/lib/commands";

test("commands keep the selected date and reject invalid calendar days and ranges", () => {
  const run = (s: string) => commandUrl(s, "2025-12-15");
  expect(run("sleep 7d")).toBe("/sleep?days=7&end=2025-12-15");
  expect(run("HRV vs oura")).toBe("/oura?metric=hrv&end=2025-12-15");
  expect(run("day 2025-12-10")).toBe("/?end=2025-12-10");
  expect(run("trend rhr 90d")).toBe("/trends?metric=resting_hr&days=90&end=2025-12-15");
  for (const s of suggestions("2025-12-15")) expect(run(s)).toBeDefined();
  for (const s of ["day 2025-02-29", "sleep 0d", "trend rhr 999d", "trend constructor 1d"]) expect(run(s)).toBeUndefined();
});
