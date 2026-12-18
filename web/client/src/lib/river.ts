export const hour = 3600000;
export const day = 24 * hour;
export const lanes = {
  battery: { name: "Body Battery", color: "#42ead0", unit: "/ 100", path: "/stress" },
  sleep: { name: "Sleep", color: "#b39aff", unit: "", path: "/sleep" },
  hrv: { name: "HRV", color: "#62baff", unit: "ms", path: "/trends?metric=hrv" },
  heart: { name: "Resting HR", color: "#ff7088", unit: "bpm", path: "/heart-rate" },
  stress: { name: "Stress", color: "#ffad56", unit: "/ 100", path: "/stress" },
  load: { name: "Training load", color: "#beec72", unit: "7d", path: "/training" },
};
export type Lane = keyof typeof lanes;
export const keys = Object.keys(lanes) as Lane[];
export type Day = Record<
  | Lane
  | "steps"
  | "goal"
  | "calories"
  | "active"
  | "floors"
  | "oxygen"
  | "intensity"
  | "target"
  | "fitness"
  | "age"
  | "peak"
  | "wake"
  | "charged"
  | "drained"
  | "deep"
  | "light"
  | "rem"
  | "awake"
  | "baseline_low"
  | "baseline_upper"
  | "readiness"
  | "recovery",
  number | null
> & {
  date: string;
  level: string | null;
  feedback: string | null;
  status: string | null;
};
export type Activity = {
  date: string;
  id: number;
  name: string;
  type: string;
  avg_hr: number | null;
  duration_min: number;
  distance_km: number;
  training_load: number | null;
};
export type Point = [number, number, number?];
export type Series = Record<Lane, Point[]>;
export const stages = ["Deep", "Light", "REM", "Awake"];
export const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
});
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });
export const dateKey = (ms: number) => calendar.format(ms);
export const label = (ms: number, options: Intl.DateTimeFormatOptions) =>
  new Date(ms).toLocaleDateString("en-US", { timeZone: "America/New_York", ...options });

// Garmin activity timestamps are Eastern wall times without a UTC offset.
const easternHour = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hourCycle: "h23",
  hour: "numeric",
});
export function eastern(value: string) {
  const time = value.replace(" ", "T");
  if (/Z$|[+-]\d\d:\d\d$/.test(time)) return Date.parse(time);
  const utc = Date.parse(time + (time.length === 10 ? "T00:00:00Z" : "Z"));
  if (!Number.isFinite(utc)) return NaN;
  const guess = utc + 4 * hour;
  return Number(easternHour.format(guess)) === new Date(utc).getUTCHours() ? guess : guess + hour;
}
export function duration(seconds?: number | null) {
  if (seconds == null) return "—";
  const m = Math.round(seconds / 60);
  return Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m";
}
export function measure(key: Lane, value?: number | null) {
  if (value == null) return "—";
  return key === "sleep" ? duration(value) : String(Math.round(value));
}

export function historySeries(rows: Day[], activities: Activity[], now: number) {
  const daily: Series = { heart: [], sleep: [], battery: [], hrv: [], stress: [], load: [] };
  const loads = new Map<string, number>();
  for (const a of activities) {
    const date = a.date.slice(0, 10);
    loads.set(date, (loads.get(date) ?? 0) + (a.training_load ?? 0));
  }
  const dates = new Map<string, Day>();
  for (const row of rows) {
    let load = 0;
    for (let i = 0; i < 7; i++)
      load += loads.get(new Date(Date.parse(row.date) - i * day).toISOString().slice(0, 10)) ?? 0;
    const data = { ...row, load };
    dates.set(row.date, data);
    const time = Math.min(now, eastern(row.date) + 12 * hour);
    for (const key of keys) {
      const value = data[key];
      if (value != null) daily[key].push([time, value]);
    }
  }
  return { daily, dates };
}

export function reading(points: Point[], at: number, key: Lane) {
  const p = points.findLast((point) => point[0] <= at);
  if (!p) return;
  if (key === "sleep") return at < p[2]! ? stages[p[1]] : undefined;
  if (at - p[0] <= (key === "hrv" ? 6 : 4) * 60000) return String(p[1]);
}

export function nights(levels: Point[]) {
  const result: { start: number; end: number }[] = [];
  for (const [start, , end] of levels) {
    if (!end) continue;
    const previous = result.at(-1);
    if (previous && start - previous.end < hour) previous.end = end;
    else result.push({ start, end });
  }
  return result;
}
