import { formatMinutes } from "../lib/format";

export const metrics = {
  readiness: ["Training readiness", "", "#74e7ff", "/training"],
  battery: ["Body Battery", "", "#61e6c5", "/stress"],
  sleep: ["Sleep", "", "#b4a1ff", "/sleep"],
  hrv: ["HRV", "ms", "#66ddff", "/trends?metric=hrv"],
  resting: ["Resting HR", "bpm", "#ff839d", "/heart-rate"],
  stress: ["Stress", "", "#ffc180", "/stress"],
  load: ["7-day load", "", "#7faaff", "/activities"],
} as const;
export type Metric = keyof typeof metrics;
export const keys = Object.keys(metrics) as Metric[];
export type Reading = number | null | undefined;
export type Day = {
  day: string;
  level?: string;
  feedback?: string;
  status?: string;
} & Partial<Record<Metric | "deep" | "rem" | "recovery_time" | "wake" | "charged" | "drained" |
    "baseline_low" | "baseline_upper" | "steps" | "daily_step_goal" | "calories" | "active_kilocalories" |
    "intensity" | "intensity_minutes_goal" | "floors" | "spo2" | "low_stress_seconds" | "medium_stress_seconds" | "high_stress_seconds", Reading>>;

export interface Activity {
  id: number;
  date: string;
  name: string;
  type: string;
  duration: Reading;
  distance: Reading;
  hr: Reading;
  load: Reading;
}

export interface WallData {
  days: Day[];
  activities: Activity[];
  age: { fitness_age: number; chronological_age: number } | null;
}

export const todayET = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
export function shift(day: string, count: number) {
  return new Date(Date.parse(day) + count * 86400000).toISOString().slice(0, 10);
}
export function validDate(value: string, today: string) {
  return /^\d{4}-\d\d-\d\d$/.test(value) && value >= "1900-01-01" && value <= today &&
    Number.isFinite(Date.parse(value)) && shift(value, 0) === value ? value : today;
}

export function series(data: WallData, end: string, count: number) {
  const byDate = new Map(data.days.map(d => [d.day, d]));
  return Array.from({ length: count }, (_, i): Day => {
    const day = shift(end, i - count + 1);
    const start = shift(day, -6);
    const loads = data.activities.filter(a => a.date >= start && a.date.slice(0, 10) <= day && a.load != null);
    const load = loads.length ? loads.reduce((sum, a) => sum + a.load!, 0) : null;
    return { day, ...byDate.get(day), load };
  });
}

export function value(n: Reading, key?: Metric) {
  if (n == null || n < 0) return "—";
  return key === "sleep" ? formatMinutes(Math.round(n / 60)) : Math.round(n).toLocaleString("en-US");
}

export const words = (s?: string) => s?.toLowerCase().replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
