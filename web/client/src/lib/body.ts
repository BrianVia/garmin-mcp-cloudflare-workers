import type { OuraNight } from "../../../src/routes/oura";
import type { TonalStatus } from "../../../src/routes/tonal";
import { display, type Day, type Metric } from "./coach";

export const muscles = [
  "Chest",
  "Shoulders",
  "Back",
  "Triceps",
  "Biceps",
  "Abs",
  "Obliques",
  "Quads",
  "Glutes",
  "Hamstrings",
  "Calves",
] as const;
export type Muscle = (typeof muscles)[number];
export const systems = ["Head", "Heart", "Energy", "Cardio"] as const;
export type System = (typeof systems)[number];
export type Region = Muscle | System;
export type Topic = Region | "Legs" | "Ready" | "Arms" | "Core";
const groups = {
  Legs: ["Quads", "Glutes", "Hamstrings", "Calves"],
  Arms: ["Shoulders", "Triceps", "Biceps"],
  Core: ["Abs", "Obliques"],
} as const;
export const signals: Record<System, Metric[]> = {
  Head: ["sleep", "stress", "deep", "rem"],
  Heart: ["resting", "hrv"],
  Energy: ["readiness", "battery"],
  Cardio: ["load", "steps"],
};
export function parseBody(text: string): Topic | undefined {
  if (/\b(what|which).*\bready\b|\bready (muscles|regions)\b|what.*can i train/i.test(text)) return "Ready";
  if (/\blegs?\b|lower body/i.test(text)) return "Legs";
  if (/\barms?\b/i.test(text)) return "Arms";
  if (/\bcore\b/i.test(text)) return "Core";
  if (/\bheart\b(?! rate)/i.test(text)) return "Heart";
  if (/\bhead\b/i.test(text)) return "Head";
  if (/\baura\b|temperature|whole body/i.test(text)) return "Energy";
  if (/\blungs?\b|cardio/i.test(text)) return "Cardio";
  return muscles.find((m) => new RegExp("\\b" + m.replace(/s$/, "s?") + "\\b", "i").test(text));
}

export function grade(score?: number | null) {
  return score == null ? "Missing" : score >= 80 ? "Ready" : score >= 50 ? "Steady" : "Recover";
}
export function weeklySeries(days: Day[], metric: Metric) {
  return days
    .slice(-7)
    .map((row, i) => (metric === "load" ? weeklyLoad(days.slice(0, days.length - 6 + i)) : row[metric]));
}
export function weeklyLoad(days: Day[]) {
  const values = days
    .slice(-7)
    .map((d) => d.load)
    .filter((n) => n != null);
  return values.length ? Math.round(values.reduce((sum, n) => sum + n, 0)) : null;
}

type Nights = Record<string, OuraNight | null | undefined>;
type Lift = { date: string; type: string; training_load?: number | null; duration_min?: number | null };

const average = (values: (number | null | undefined)[], min = 1) => {
  const v = values.filter((n): n is number => n != null);
  return v.length >= min ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const lowest = (values: (number | null | undefined)[]) => {
  const v = values.filter((n): n is number => n != null);
  return v.length ? Math.min(...v) : null;
};
const legWork = /run|hik|cycl|bik|ski|stair/i;

/**
 * One rule per signal, so each device leads where it measures best:
 * - Overnight (sleep score, HRV, resting HR): the ring first, the watch when the ring has no night.
 * - Daytime (stress, Body Battery, training load, workouts): the watch, the only source.
 * - Readiness: both devices get one equal vote.
 * - Muscles: Tonal readiness, capped by Garmin leg workouts from the last two days.
 */
export function bodyState(days: Day[], nights: Nights = {}, tonal?: TonalStatus, activities: Lift[] = []) {
  const d = days.at(-1)!;
  const night = nights[d.day] ?? undefined;
  const prior = days.slice(-8, -1);

  // Heart: judge each device against its own last 7 nights, never one device's reading against the other's baseline.
  const ringRest = average(prior.map((r) => nights[r.day]?.resting), 3);
  const ringHrv = average(prior.map((r) => nights[r.day]?.hrv), 3);
  const watchRest = average(prior.map((r) => r.resting), 3);
  const ring = night?.hrv != null && night.resting != null && ringRest != null && ringHrv != null;
  const watch = d.resting != null && watchRest != null;
  const source = ring ? "Oura" : watch ? "Garmin" : null;
  const rest = ring ? night!.resting! : d.resting;
  const restBase = ring ? ringRest : watchRest;
  // ponytail: Oura has no published HRV band here, so 85% of its 7-night mean stands in for Garmin's lower bound.
  const hrvLow = ring ? night!.hrv! < ringHrv! * 0.85 : d.baseline_low != null && d.hrv != null && d.hrv < d.baseline_low;
  const flags = source
    ? [hrvLow && "HRV below baseline", rest! >= Math.round(restBase!) + 5 && "resting HR up by at least 5 bpm"].filter(Boolean)
    : [];
  const heart = [
    source ? (flags.length ? flags.join(" and ") : "No flag") + ` (judged on ${source})` : "Too little baseline data to compare",
    night && `Oura overnight minimum ${display("resting", night.resting)}, HRV ${display("hrv", night.hrv)}` +
      (ringRest != null ? ` vs ${Math.round(ringRest)} bpm and ${Math.round(ringHrv ?? 0)} ms over its last 7 nights` : ""),
    watchRest != null && d.resting != null && `Garmin resting HR ${d.resting} bpm vs ${Math.round(watchRest)} over the prior week`,
    d.baseline_low != null && d.hrv != null && `Garmin HRV ${d.hrv} ms vs its lower bound of ${d.baseline_low}`,
  ].filter(Boolean);

  const sleepScore = night?.score ?? d.sleepScore;
  const head = lowest([sleepScore, d.stress == null ? null : 100 - d.stress]);

  const watchReady = average([d.readiness, d.battery]);
  const ready = average([watchReady, night?.readiness]);
  const aura = ready == null ? null : Math.round(ready - Math.abs(night?.temperature ?? 0) * 15);

  const load = weeklyLoad(days),
    lastWeek = weeklyLoad(days.slice(0, -7));

  // Legs: today's leg workouts count in full, yesterday's at half.
  // ponytail: fixed load cut-offs (150 / 60); tune once real Garmin loads are visible on the map.
  const yesterday = days.at(-2)?.day;
  const strain = activities
    .filter((a) => legWork.test(a.type))
    .reduce((sum, a) => {
      const date = a.date.slice(0, 10);
      const work = a.training_load ?? a.duration_min ?? 0;
      return sum + (date === d.day ? work : date === yesterday ? work / 2 : 0);
    }, 0);
  const legCap = strain >= 150 ? 45 : strain >= 60 ? 70 : null;

  const scores = Object.fromEntries(
    muscles.map((m) => [m, (groups.Legs as readonly string[]).includes(m) ? lowest([tonal?.readiness[m], legCap]) : tonal?.readiness[m] ?? null]),
  ) as Record<Muscle, number | null>;

  const status = {
    Head: grade(head),
    Heart: flags.length ? "Recover" : source ? "Ready" : "Missing",
    Energy: grade(aura),
    Cardio: load == null || !lastWeek ? "Missing" : load > lastWeek * 1.3 ? "Recover" : load > lastWeek ? "Steady" : "Ready",
    ...Object.fromEntries(muscles.map((m) => [m, grade(scores[m])])),
  } as Record<Region, ReturnType<typeof grade>>;

  const reasons = {
    Heart: heart.join(". ") + ".",
    Head: `Sleep score ${sleepScore ?? "—"}${night?.score != null ? " (Oura)" : d.sleepScore != null ? " (Garmin)" : ""} · stress ${d.stress ?? "—"}. Garmin sleep ${display("sleep", d.sleep)}${night?.score != null && d.sleepScore != null ? `, Garmin score ${d.sleepScore}` : ""}.`,
    Energy: `Garmin readiness ${d.readiness ?? "—"} · Body Battery ${d.battery ?? "—"} · Oura readiness ${night?.readiness ?? "—"}, one vote per device. Oura temperature deviation ${night?.temperature == null ? "—" : night.temperature + " °C"}.`,
    Cardio: `Seven-day load was ${load ?? "—"}, compared with ${lastWeek ?? "—"} the week before.`,
    Legs: legCap == null
      ? "No hard Garmin leg workout in the last two days."
      : `Garmin leg workouts in the last two days add up to load ${Math.round(strain)}, so legs are capped at ${legCap}.`,
  };
  return { status, reasons, scores, load, aura };
}

export function bodyAnswer(topic: Topic, state: ReturnType<typeof bodyState>, tonal?: TonalStatus) {
  if (topic in signals) return { regions: [topic as System], text: state.reasons[topic as System] };
  const list: readonly Muscle[] =
    topic === "Ready"
      ? muscles.filter((m) => state.status[m] === "Ready")
      : topic in groups
        ? groups[topic as keyof typeof groups]
        : [topic as Muscle];
  const regions = topic === "Ready" && !tonal ? [...muscles] : [...list];
  let text: string;
  if (!tonal && topic !== "Legs") {
    text = "Tonal is unavailable.";
  } else if (topic === "Ready") {
    text =
      list.length === 1 ? "One muscle group scored at least 80." : `${list.length} muscle groups scored at least 80.`;
  } else {
    const scores = list.map((m) => state.scores[m]).filter((v) => v != null);
    if (!scores.length) text = "No current Tonal score.";
    else if (list.length === 1) text = `Current readiness is ${scores[0]} out of 100.`;
    else text = `Current readiness ranges from ${Math.min(...scores)} to ${Math.max(...scores)}.`;
  }
  return { regions, text: topic === "Legs" ? `${text} ${state.reasons.Legs} ${state.reasons.Cardio}` : text };
}
