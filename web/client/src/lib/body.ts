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

export function bodyState(days: Day[], night?: OuraNight, tonal?: TonalStatus, locked = !tonal) {
  const d = days.at(-1)!;
  const rest = days
    .slice(-8, -1)
    .map((row) => row.resting)
    .filter((v) => v != null);
  const baseline = rest.length >= 3 ? Math.round(rest.reduce((a, b) => a + b) / rest.length) : null;
  const elevated = baseline != null && d.resting != null && d.resting >= baseline + 5;
  const low = d.baseline_low != null && d.hrv != null && d.hrv < d.baseline_low;
  const heart = [
    baseline != null && d.resting != null && `Resting HR ${d.resting} bpm vs ${baseline} over the prior week`,
    d.baseline_low != null && d.hrv != null && `HRV ${d.hrv} ms vs a Garmin lower bound of ${d.baseline_low}`,
    night && `Oura overnight minimum ${display("resting", night.resting)}, HRV ${display("hrv", night.hrv)}`,
  ].filter(Boolean);
  const compared = heart.length > (night ? 1 : 0);
  const flags = [low && "HRV below baseline", elevated && "resting HR up by at least 5 bpm"].filter(Boolean);
  const verdict = flags.length
    ? flags.join(" and ")
    : compared
      ? "No flag on the available readings"
      : "Too little baseline data to compare";
  const head = [d.sleepScore, night?.score, d.stress == null ? null : 100 - d.stress].filter((v) => v != null);
  const energy = [d.battery, d.readiness, night?.readiness].filter((v) => v != null);
  const load = weeklyLoad(days),
    prior = weeklyLoad(days.slice(0, -7));
  const aura = energy.length
    ? Math.round(energy.reduce((a, b) => a + b) / energy.length) - Math.abs(night?.temperature ?? 0) * 15
    : null;
  const status = {
    Head: grade(head.length ? Math.min(...head) : null),
    Heart: flags.length ? "Recover" : compared ? "Ready" : "Missing",
    Energy: grade(aura),
    Cardio: load == null || !prior ? "Missing" : load > prior * 1.3 ? "Recover" : load > prior ? "Steady" : "Ready",
  } as Record<Region, ReturnType<typeof grade> | "Locked">;
  for (const m of muscles) status[m] = locked ? "Locked" : grade(tonal?.readiness[m]);
  const reasons = {
    Heart: [verdict, ...heart].join(". ") + ".",
    Head: `Garmin sleep ${display("sleep", d.sleep)} · score ${d.sleepScore ?? "—"} · stress ${d.stress ?? "—"}. Oura sleep score ${night?.score ?? "—"}.`,
    Energy: `Readiness ${d.readiness ?? "—"} · Body Battery ${d.battery ?? "—"}. Oura temperature deviation ${night?.temperature == null ? "—" : night.temperature + " °C"}.`,
    Cardio: `Seven-day load was ${load ?? "—"}, compared with ${prior ?? "—"} the week before.`,
  };
  return { status, reasons, load, aura };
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
  if (!tonal) {
    text = state.status.Chest === "Locked" ? "Unlock Tonal to see current muscle readiness." : "Tonal is unavailable.";
  } else if (topic === "Ready") {
    text =
      list.length === 1 ? "One muscle group scored at least 80." : `${list.length} muscle groups scored at least 80.`;
  } else {
    const scores = list.map((m) => tonal.readiness[m]).filter((v) => v != null);
    if (!scores.length) text = "No current Tonal score.";
    else if (list.length === 1) text = `Current readiness is ${scores[0]} out of 100.`;
    else text = `Current readiness ranges from ${Math.min(...scores)} to ${Math.max(...scores)}.`;
  }
  return { regions, text: topic === "Legs" ? text + " " + state.reasons.Cardio : text };
}
