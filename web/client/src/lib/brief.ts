interface DailyRow {
  calendar_date: string;
  body_battery_most_recent: number;
  total_steps: number;
  daily_step_goal: number;
  resting_heart_rate: number;
  average_stress_level: number;
  body_battery_at_wake: number;
  average_spo2: number;
  floors_ascended: number;
  total_kilocalories: number;
  active_kilocalories: number;
  moderate_intensity_minutes: number;
  vigorous_intensity_minutes: number;
  intensity_minutes_goal: number;
}

interface SleepRow {
  calendar_date: string;
  sleep_time_seconds: number;
  deep_min: number;
  light_min: number;
  rem_min: number;
  awake_min: number;
}

interface TrainingRow {
  calendar_date: string;
  score: number;
}

interface HrvRow {
  calendar_date: string;
  weekly_avg: number;
  last_night: number;
  status: string;
  baseline_low: number;
  baseline_upper: number;
}

interface BatteryRow {
  calendar_date: string;
  charged: number;
  drained: number;
  highest: number;
  lowest: number;
  most_recent: number;
  at_wake: number;
}

export interface DashboardData {
  training_load: { calendar_date: string; load: number | null }[];
  daily: DailyRow[];
  sleep: SleepRow[];
  training: TrainingRow[];
  hrv: HrvRow[];
  fitness_age: { chronological_age: number; fitness_age: number } | null;
  body_battery: BatteryRow[];
}

export function offset(day: string, amount: number) {
  return new Date(Date.parse(day) + amount * 86400000).toISOString().slice(0, 10);
}

export function readings(data: DashboardData, day: string) {
  const onDay = <T extends { calendar_date: string }>(rows: T[]) => rows.find(row => row.calendar_date === day);
  const daily = onDay(data.daily);
  const sleep = onDay(data.sleep);
  const hrv = onDay(data.hrv);
  const battery = onDay(data.body_battery);
  const start = offset(day, -6);
  const loads = data.training_load.filter(r => r.calendar_date >= start && r.calendar_date <= day);
  const stress = daily?.average_stress_level;
  return {
    day, daily, battery, training: onDay(data.training), sleep, hrv,
    sleepMin: sleep?.sleep_time_seconds == null ? undefined : Math.round(sleep.sleep_time_seconds / 60),
    variability: hrv?.last_night,
    heart: daily?.resting_heart_rate,
    energy: battery?.most_recent ?? daily?.body_battery_most_recent,
    stress: stress != null && stress >= 0 ? stress : undefined,
    load: loads.length === 0 && daily ? 0 : loads.some(r => r.load != null)
      ? Math.round(loads.reduce((total, r) => total + (r.load ?? 0), 0)) : undefined,
    steps: daily?.total_steps,
  };
}

export type Reading = ReturnType<typeof readings>;
export type Signal = "sleepMin" | "variability" | "heart" | "energy" | "stress" | "load" | "steps";

export function greeting(score?: number) {
  if (score == null) return "Hello,";
  if (score >= 75) return "You’re ready,";
  if (score >= 50) return "Steady today,";
  return "Go easy,";
}

export function change(now?: number, previous?: number) {
  if (now == null || previous == null) return "";
  if (now === previous) return "unchanged from yesterday";
  const delta = Math.abs(now - previous);
  return `${now > previous ? "up" : "down"} ${delta} point${delta === 1 ? "" : "s"} since yesterday`;
}
