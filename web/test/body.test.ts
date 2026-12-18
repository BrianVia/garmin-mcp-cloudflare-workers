import { expect, test } from "bun:test";
import { bodyAnswer, bodyState, grade, parseBody } from "../client/src/lib/body";

const dates = (n: number) => Array.from({ length: n }, (_, i) => "2026-12-" + String(i + 1).padStart(2, "0"));
const week = (fields: object, n = 14) => dates(n).map((day) => ({ day, ...fields }));
const ouraWeek = (fields: object, n = 14) => Object.fromEntries(dates(n).map((day) => [day, { day, ...fields }]));
const last = <T>(xs: T[]) => xs[xs.length - 1]!;

test("body questions leave metric and time follow-ups to the coach", () => {
  expect(
    ["how are my legs?", "what's ready to train?", "why is my heart flagged?", "my quad", "heart rate", "what about 14 days?"].map(parseBody),
  ).toEqual(["Legs", "Ready", "Heart", "Quads", undefined, undefined]);
});

test("grades scores and shows missing muscles without Tonal", () => {
  expect([null, 0, 49, 50, 79, 80, 100].map(grade)).toEqual(["Missing", "Recover", "Recover", "Steady", "Steady", "Ready", "Ready"]);
  expect(bodyState(week({})).status.Chest).toBe("Missing");
});

test("sleep prefers the Oura score and falls back to Garmin on nights without the ring", () => {
  const days = week({ sleepScore: 90, stress: 10 });
  const day = last(days).day;
  expect(bodyState(days, { [day]: { day, score: 55 } }).status.Head).toBe("Steady");
  expect(bodyState(days, { [day]: { day, score: 55 } }).reasons.Head).toContain("55 (Oura)");
  expect(bodyState(days, {}).status.Head).toBe("Ready");
  expect(bodyState(week({ sleepScore: 90, stress: 70 })).status.Head).toBe("Recover");
});

test("readiness gives each device one vote, then the temperature penalty", () => {
  const days = week({ readiness: 90, battery: 70 });
  const day = last(days).day;
  // Garmin (90 + 70) / 2 = 80, Oura 40 → 60. Before, Garmin's two scores outvoted Oura 2 to 1 (66.7).
  expect(bodyState(days, { [day]: { day, readiness: 40, temperature: 0 } }).aura).toBe(60);
  expect(bodyState(days, { [day]: { day, readiness: 40, temperature: 0.4 } }).aura).toBe(54);
  expect(bodyState(days).aura).toBe(80);
});

test("heart judges Oura against Oura's own nights and Garmin against Garmin's", () => {
  const days = week({ resting: 50, hrv: 62, baseline_low: 55 });
  const nights = ouraWeek({ resting: 46, hrv: 60 });
  const day = last(days).day;
  expect(bodyState(days, nights).status.Heart).toBe("Ready");
  expect(bodyState(days, nights).reasons.Heart).toContain("judged on Oura");
  // Oura sees a rough night that Garmin misses: the ring now flags it.
  expect(bodyState(days, { ...nights, [day]: { day, resting: 52, hrv: 45 } }).reasons.Heart).toContain("HRV below baseline and resting HR up");
  // A ring reading of 46 bpm is never compared against Garmin's 50 bpm baseline.
  expect(bodyState(days, { ...nights, [day]: { day, resting: 46, hrv: 60 } }).status.Heart).toBe("Ready");
  // No ring that night: Garmin decides, on its own baseline.
  const garmin = week({ resting: 50, hrv: 62, baseline_low: 55 });
  Object.assign(last(garmin), { resting: 56 });
  expect(bodyState(garmin, { ...nights, [day]: null }).reasons.Heart).toMatch(/up by at least 5 bpm \(judged on Garmin\)/);
  expect(bodyState([{ day }]).status.Heart).toBe("Missing");
});

test("Garmin leg workouts cap Tonal leg readiness; upper body is untouched", () => {
  const days = week({});
  const [today, yesterday] = [last(days).day, days.at(-2)!.day];
  const tonal = { readiness: { Quads: 100, Calves: 100, Chest: 100 } };
  const hard = [{ date: today + "T07:00:00", type: "running", training_load: 160 }];
  const easy = [{ date: yesterday + "T07:00:00", type: "trail_running", training_load: 130 }];
  const walk = [{ date: today + "T07:00:00", type: "walking", training_load: 400 }];
  expect(bodyState(days, {}, tonal, hard).status).toMatchObject({ Quads: "Recover", Calves: "Recover", Chest: "Ready" });
  expect(bodyState(days, {}, tonal, easy).status).toMatchObject({ Quads: "Steady", Chest: "Ready" });
  expect(bodyState(days, {}, tonal, walk).status.Quads).toBe("Ready");
  // Without Tonal, a hard run still shows on the legs.
  expect(bodyState(days, {}, undefined, hard).status).toMatchObject({ Quads: "Recover", Chest: "Missing" });
  expect(bodyAnswer("Legs", bodyState(days, {}, tonal, hard), tonal).text).toContain("capped at 45");
});

test("changing the Garmin date moves the map, while the Tonal snapshot stays current", () => {
  const days = week({ readiness: 86, battery: 86, load: 10, stress: 14 });
  const tonal = { readiness: { Quads: 70 } };
  const today = bodyState(days, {}, tonal);
  days.push({ day: "2026-12-15", readiness: 41, battery: 20, stress: 65, load: 97 });
  const next = bodyState(days, {}, tonal);
  expect(today.status).toMatchObject({ Energy: "Ready", Head: "Ready", Cardio: "Ready", Quads: "Steady" });
  expect(next.status).toMatchObject({ Energy: "Recover", Head: "Recover", Cardio: "Recover", Quads: "Steady" });
  expect(bodyAnswer("Legs", next, tonal).regions).toEqual(["Quads", "Glutes", "Hamstrings", "Calves"]);
});
