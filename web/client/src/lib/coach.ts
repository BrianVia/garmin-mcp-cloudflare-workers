import type { OuraNight } from "../../../src/routes/oura";
import { addDays, localToday } from "../../../src/brief";
export { addDays, localToday };

export const metrics = {
  readiness: ["Readiness", "", "/training", "var(--teal)"],
  battery: ["Body Battery", "", "/stress", "var(--mint)"],
  sleep: ["Sleep", "", "/sleep", "var(--violet)"],
  hrv: ["HRV", "ms", "/trends?metric=hrv", "var(--teal)"],
  resting: ["Resting HR", "bpm", "/heart-rate", "var(--coral)"],
  stress: ["Stress", "", "/stress", "var(--amber)"],
  load: ["Training load", "", "/activities", "var(--teal)"],
  deep: ["Deep sleep", "", "/sleep", "var(--indigo)"],
  rem: ["REM sleep", "", "/sleep", "var(--violet)"],
  steps: ["Steps", "", "/trends?metric=steps", "var(--mint)"],
  intensity: ["Intensity", "min", "/trends?metric=active_minutes", "var(--amber)"],
  floors: ["Floors", "", "/trends?metric=floors", "var(--teal)"],
  spo2: ["SpO₂", "%", "/trends?metric=spo2", "var(--cyan)"],
  calories: ["Calories", "kcal", "/trends?metric=calories", "var(--amber)"],
} as const;
export type Metric = keyof typeof metrics;
export function details(metric: Metric, day: string) {
  const path = metrics[metric][2];
  if (["/sleep", "/heart-rate", "/stress"].includes(path)) return path + "?date=" + day + "&end=" + day;
  if (["/activities", "/training"].includes(path)) return path + "?end=" + day;
  return path;
}

export function monthEnding(date: string) {
  const end = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) ? date : localToday();
  return { start: addDays(end, -29), end };
}

export type Day = Record<Metric, number | null> & {
  day: string;
  status: string | null;
  baseline_low: number | null;
  baseline_upper: number | null;
  charged: number | null;
  drained: number | null;
  at_wake: number | null;
  daily_step_goal: number | null;
  intensity_minutes_goal: number | null;
  active_kilocalories: number | null;
  low_stress_seconds: number | null;
  medium_stress_seconds: number | null;
  high_stress_seconds: number | null;
};

export type Question = { metric: Metric; days: number; oura: boolean };
export const keyOf = (q: Question) => [q.metric, q.days, q.oura].join("-");
export const isSleep = (m: Metric) => ["sleep", "deep", "rem"].includes(m);
export function display(m: Metric, n: number | null) {
  if (n == null) return "—";
  const rounded = Math.round(n);
  if (isSleep(m)) return rounded < 60 ? rounded + "m" : Math.floor(rounded / 60) + "h " + (rounded % 60) + "m";
  const number = m === "steps" || m === "calories" ? rounded : Math.round(n * 10) / 10;
  return [number.toLocaleString("en-US"), metrics[m][1]].join(" ").trim();
}

const patterns: [RegExp, Metric][] = [
  [/hrv|variability/i, "hrv"],
  [/resting|rhr|heart rate|pulse|\bhr\b/i, "resting"],
  [/deep/i, "deep"],
  [/\brem\b/i, "rem"],
  [/sleep|slept/i, "sleep"],
  [/battery|energy/i, "battery"],
  [/stress/i, "stress"],
  [/load|workload/i, "load"],
  [/intensity|active minutes/i, "intensity"],
  [/step/i, "steps"],
  [/floor/i, "floors"],
  [/oxygen|spo2|spo₂/i, "spo2"],
  [/calor|kcal/i, "calories"],
  [/readiness|recover|ready|\brun\b|train|hard|workout|push|\brest(ed)?\b|how am i/i, "readiness"],
];

export function parse(text: string, previous?: Question): Question | null {
  const oura = /\boura\b|\bring\b|both devices/i.test(text);
  const found = patterns.find(([re]) => re.test(text))?.[1];
  const match = text.match(/(\d+)[ -]*(days?|nights?|weeks?|d|w)\b/i);
  const followUp = !found && previous && (match || /week|month|today|last night|oura|garmin/i.test(text));
  const metric = found ?? (followUp ? previous.metric : oura ? "sleep" : null);
  if (!metric || (oura && !["sleep", "hrv", "resting", "deep", "rem", "readiness"].includes(metric))) return null;
  let days = metric === "readiness" ? 1 : 7;
  if (match) days = Number(match[1]) * (/w/i.test(match[2]!) ? 7 : 1);
  else if (/month/i.test(text)) days = 30;
  else if (/week/i.test(text)) days = 7;
  else if (/today|last night/i.test(text)) days = 1;
  else if (followUp) days = previous.days;
  if (days < 1 || days > 30 || /year|months|\d+\s*month/i.test(text)) return null;
  if (/yesterday/i.test(text) && !/today/i.test(text)) return null;
  return { metric, days, oura: oura || !!(followUp && previous.oura && !/garmin/i.test(text)) };
}

export function title({ metric, days, oura }: Question) {
  const label = metrics[metric][0];
  if (oura) return `${label} · Garmin vs Oura · ${days === 1 ? "One night" : days + " days"}`;
  if (metric === "readiness" && days === 1) return "Am I recovered enough to run hard today?";
  if (metric === "sleep" && days === 7) return "How did I sleep this week vs last?";
  if (days === 1) return `${label} vs the day before`;
  return `${label} · Last ${days} days vs previous ${days}`;
}

export function verdict(d: Day) {
  if (d.readiness == null) return ["Readiness", "pending"];
  if (d.readiness >= 75) return ["You’re", "well recovered"];
  if (d.readiness >= 50) return ["Keep it", "steady"];
  return ["Make today", "a recovery day"];
}

export function series(q: Question, days: Day[], nights?: OuraNight[]) {
  const current = days.slice(-q.days);
  const prior = days.slice(-2 * q.days, -q.days);
  return current.map((day, i) => {
    const night = nights?.find((n) => n.day === day.day);
    const key = q.metric === "sleep" ? "seconds" : q.metric;
    const value = night && key in night ? night[key as keyof OuraNight] : null;
    const other = typeof value === "number" ? value / (isSleep(q.metric) ? 60 : 1) : null;
    return {
      day: day.day,
      value: day[q.metric],
      compared: q.oura ? other : prior[i]![q.metric],
      comparedDay: q.oura ? day.day : prior[i]!.day,
    };
  });
}

export type Series = ReturnType<typeof series>;
export function summarize(q: Question, rows: Series) {
  // Device means must cover the same wake dates.
  const sample = q.oura ? rows.filter((r) => r.value != null && r.compared != null) : rows;
  const mean = (field: "value" | "compared") => {
    const values = sample.map((r) => r[field]).filter((n) => n != null);
    if (!values.length) return null;
    const sum = values.reduce((a, b) => a + b, 0);
    return q.metric === "load" ? sum : sum / values.length;
  };
  const value = mean("value"),
    prior = mean("compared");
  const scale = isSleep(q.metric) || ["steps", "calories"].includes(q.metric) ? 1 : 10;
  const change =
    value == null || prior == null ? null : (Math.round(value * scale) - Math.round(prior * scale)) / scale;
  return { value, prior, change, count: sample.length };
}

export function explain(q: Question, rows: Series) {
  const { metric, days, oura } = q;
  const name = metrics[metric][0];
  const { value, prior, change, count } = summarize(q, rows);
  if (value == null)
    return {
      summary: oura ? "No matching nights" : "No readings",
      detail: "Try a different period or check back after the next sync.",
    };
  if (metric === "readiness" && days === 1 && !oura) {
    const level = value >= 75 ? "High" : value >= 50 ? "Moderate" : "Low";
    const effort =
      value >= 75
        ? "That supports a harder session if you feel up to it."
        : "Save the hard run for a higher-readiness day.";
    return { summary: level + " readiness", detail: `Garmin scored readiness ${value}/100. ${effort}` };
  }
  const reading = display(metric, value);
  if (change == null) return { summary: reading, detail: `No earlier ${name.toLowerCase()} readings to compare.` };
  const diff = Math.abs(change);
  const amount = isSleep(metric) ? diff + " min" : display(metric, diff);
  const direction = isSleep(metric) ? (change > 0 ? "more" : "less") : change > 0 ? "higher" : "lower";
  const summary = change ? amount + " " + direction : "Holding steady";
  const before = display(metric, prior);
  if (oura)
    return {
      summary,
      detail: `Garmin averaged ${reading} and Oura averaged ${before} across ${count} matched ${count === 1 ? "night" : "nights"}.`,
    };
  if (metric === "sleep" && days > 1)
    return {
      summary,
      detail: `You averaged ${reading} of sleep per night compared with ${before} in the previous ${days} days.`,
    };
  const verb = days === 1 ? "was" : metric === "load" ? "totaled" : "averaged";
  return { summary, detail: `${name} ${verb} ${reading}, compared with ${before} before.` };
}
