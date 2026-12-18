export interface DashboardData {
  daily: {
    calendar_date: string;
    total_steps: number | null;
    daily_step_goal: number | null;
    resting_heart_rate: number | null;
    average_stress_level: number | null;
    body_battery_most_recent: number | null;
    body_battery_highest: number | null;
    body_battery_at_wake: number | null;
    body_battery_charged: number | null;
    body_battery_drained: number | null;
    average_spo2: number | null;
    floors_ascended: number | null;
    total_kilocalories: number | null;
    active_kilocalories: number | null;
    moderate_intensity_minutes: number | null;
    vigorous_intensity_minutes: number | null;
    intensity_minutes_goal: number | null;
    load_7d: number | null;
  }[];
  training: { calendar_date: string; score: number | null; level: string; feedback_short: string }[];
  hrv: { calendar_date: string; last_night: number | null; last_night_avg: number | null;
    status: string; baseline_low: number | null; baseline_upper: number | null }[];
  sleep: { calendar_date: string; sleep_hours: number | null; deep_min: number; rem_min: number }[];
  body_battery: { calendar_date: string; most_recent: number | null; highest: number | null;
    charged: number | null; drained: number | null; at_wake: number | null }[];
  fitness_age: { chronological_age: number; fitness_age: number } | null;
}

export const offset = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);

export function readings(data: DashboardData, date: string) {
  const rows = Array.from({ length: 14 }, (_, i) => {
    const day = offset(date, i - 13);
    const matches = (r: { calendar_date: string }) => r.calendar_date === day;
    const daily = data.daily.find(matches);
    const hrv = data.hrv.find(matches);
    const sleep = data.sleep.find(matches);
    const training = data.training.find(matches);
    const battery = data.body_battery.find(matches);
    return {
      day, daily, hrv, sleep, training, battery,
      sleepHours: sleep?.sleep_hours,
      variability: hrv?.last_night ?? hrv?.last_night_avg,
      heart: daily?.resting_heart_rate,
      stress: daily?.average_stress_level,
      load: daily?.load_7d,
      readiness: training?.score,
      energy: battery?.most_recent ?? daily?.body_battery_most_recent,
    };
  });

  function metric(key: "sleepHours" | "variability" | "heart" | "stress" | "load" | "readiness" | "energy",
    name: string, unit: string, color: string, href: string) {
    const history = rows.map(row => ({ day: row.day, value: row[key] ?? null }));
    const value = history.at(-1)!.value;
    const prior = history.slice(-8, -1).flatMap(p => p.value == null ? [] : [p.value]);
    const mean = prior.length ? prior.reduce((a, b) => a + b) / prior.length : null;
    const deviation = value == null || !mean ? 0 : Math.max(-1, Math.min(1, (value / mean - 1) * 2));
    return { key, name, unit, color, href, history, value, mean, deviation, count: prior.length };
  }
  return {
    current: rows.at(-1)!,
    planets: [
      metric("sleepHours", "Sleep", "h", "#c2abff", "/sleep?date=" + date),
      metric("variability", "HRV", "ms", "#6bdcff", "/trends?metric=hrv"),
      metric("heart", "Resting HR", "bpm", "#ff919e", "/heart-rate?date=" + date),
      metric("stress", "Stress", "", "#ffc582", "/stress?date=" + date),
      metric("load", "Training load", "", "#75edc5", "/activities?end=" + date),
    ],
    readiness: metric("readiness", "Training readiness", "", "#ffca89", "/training?date=" + date),
    energy: metric("energy", "Body Battery", "", "#81e6c2", "/stress?date=" + date),
  };
}
export type Metric = ReturnType<typeof readings>["readiness"];

export function display(value: number | null, unit = "") {
  if (value == null) return "—";
  if (unit === "h") {
    const minutes = Math.round(value * 60);
    return Math.floor(minutes / 60) + "h " + minutes % 60 + "m";
  }
  return Math.round(value).toLocaleString("en-US") + (unit ? " " + unit : "");
}

export function reportRange(day?: string): Record<string, string> {
  if (!day || !/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day))) return { days: "30" };
  return { start: offset(day, -29), end: day };
}
