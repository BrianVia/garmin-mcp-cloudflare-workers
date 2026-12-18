import { expect, test } from "bun:test";
import { bodyAnswer, bodyState, grade, parseBody } from "../client/src/lib/body";

test("body questions leave metric and time follow-ups to the coach", () => {
  expect(
    [
      "how are my legs?",
      "what's ready to train?",
      "why is my heart flagged?",
      "my quad",
      "heart rate",
      "what about 14 days?",
    ].map(parseBody),
  ).toEqual(["Legs", "Ready", "Heart", "Quads", undefined, undefined]);
});
test("distinguishes missing values, locked muscles, and current Tonal scores", () => {
  expect([null, 0, 49, 50, 79, 80, 100].map(grade)).toEqual([
    "Missing",
    "Recover",
    "Recover",
    "Steady",
    "Steady",
    "Ready",
    "Ready",
  ]);
  const days = Array.from({ length: 14 }, () => ({
    resting: 50,
    hrv: 62,
    baseline_low: 55,
    load: 5,
    battery: 80,
    readiness: 80,
  }));
  expect(bodyState(days).status.Chest).toBe("Locked");
  const tonal = { readiness: { Chest: 45, Calves: 96 } };
  const state = bodyState(days, { temperature: 1, score: 83 }, tonal, false);
  expect(state.status).toMatchObject({
    Chest: "Recover",
    Quads: "Missing",
    Heart: "Ready",
    Energy: "Steady",
    Head: "Ready",
  });
  expect(bodyAnswer("Ready", state, tonal).regions).toEqual(["Calves"]);
  expect(state.load).toBe(35);
  days.at(-1).resting = 55;
  expect(bodyState(days).reasons.Heart).toContain("up by at least 5");
  days.at(-1).hrv = 50;
  expect(bodyState(days).reasons.Heart).toContain("below baseline");
  expect(bodyState([{}]).status.Heart).toBe("Missing");
});

test("Oura overnight data alone does not establish a Garmin heart baseline", () => {
  const sample = bodyState([{}], { resting: 49, hrv: 61 });
  expect(sample.status.Heart).toBe("Missing");
  expect(sample.reasons.Heart).toContain("overnight minimum 49");
});

test("changing the Garmin date moves the map, while the Tonal snapshot stays current", () => {
  const days = Array.from({ length: 14 }, () => ({ readiness: 86, battery: 86, load: 10, stress: 14 }));
  const tonal = { readiness: { Quads: 70 } };
  const today = bodyState(days, undefined, tonal);
  days.push({ readiness: 41, battery: 20, stress: 65, load: 97 });
  const next = bodyState(days, undefined, tonal);
  expect(today.status).toMatchObject({ Energy: "Ready", Head: "Ready", Cardio: "Ready", Quads: "Steady" });
  expect(next.status).toMatchObject({ Energy: "Recover", Head: "Recover", Cardio: "Recover", Quads: "Steady" });
  expect(bodyAnswer("Legs", next, tonal).regions).toEqual(["Quads", "Glutes", "Hamstrings", "Calves"]);
});
