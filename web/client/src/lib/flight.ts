interface DailyRow {
  calendar_date: string;
  last_hr: number;
  avg_hr: number;
  load_7d: number;
  training_status: string;
  stress_qualifier: string;
  body_battery_most_recent: number;
  total_steps: number;
  daily_step_goal: number;
  resting_heart_rate: number;
  average_stress_level: number;
  body_battery_highest: number;
  body_battery_lowest: number;
  body_battery_charged: number;
  body_battery_drained: number;
  body_battery_at_wake: number;
  average_spo2: number;
  floors_ascended: number;
  total_kilocalories: number;
  active_kilocalories: number;
  moderate_intensity_minutes: number;
  vigorous_intensity_minutes: number;
  intensity_minutes_goal: number;
  low_stress_seconds: number;
  medium_stress_seconds: number;
  high_stress_seconds: number;
}

interface SleepRow {
  calendar_date: string;
  sleep_hours: number;
  deep_min: number;
  light_min: number;
  rem_min: number;
  awake_min: number;
  average_hr_sleep: number;
}

interface TrainingRow {
  calendar_date: string;
  score: number;
  level: string;
  acwr_factor_feedback: string;
  feedback_short: string;
  recovery_time: number;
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

export interface Activity {
  id: number;
  name: string;
  type: string;
  date: string;
  duration_min: number;
  distance_km: number;
  avg_hr: number;
}

export interface DashboardData {
  daily: DailyRow[];
  sleep: SleepRow[];
  training: TrainingRow[];
  hrv: HrvRow[];
  fitness_age: { chronological_age: number; fitness_age: number } | null;
  body_battery: BatteryRow[];
}

export const todayET = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
export const offset = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);

export function validDay(day: string) {
  return /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) &&
    day >= "1900-01-01" && day <= todayET() && offset(day, 0) === day;
}

export function historyRange(end: string): Record<string, string> {
  return validDay(end) ? { start: offset(end, -29), end } : { days: "30" };
}

export function readings(data: DashboardData | null, date: string) {
  const onDate = (row: { calendar_date: string }) => row.calendar_date === date;
  const day = data?.daily.find(onDate);
  const hrv = data?.hrv.find(onDate);
  const sleep = data?.sleep.find(onDate);
  const training = data?.training.find(onDate);
  const battery = data?.body_battery.find(onDate);
  const previous = data?.training.find(row => row.calendar_date === offset(date, -1));
  const delta = training?.score != null && previous?.score != null ? training.score - previous.score : null;
  const loadStatus = [day?.training_status, training?.acwr_factor_feedback];
  const alerts = [];
  if (hrv?.last_night != null && hrv.baseline_low != null && hrv.last_night < hrv.baseline_low)
    alerts.push({ label: "HRV below baseline", path: "/heart-rate" });
  if (sleep?.sleep_hours != null && sleep.sleep_hours < 7)
    alerts.push({ label: "Sleep under 7h", path: "/sleep" });
  if ((day?.average_stress_level ?? 0) >= 76 || day?.stress_qualifier === "HIGH")
    alerts.push({ label: "High stress", path: "/stress" });
  if (loadStatus.some(status => /OVER_?REACH|VERY_HIGH|EXCESSIVE/i.test(status ?? "")))
    alerts.push({ label: "Excess load", path: "/training" });
  return { day, hrv, sleep, training, battery, delta, alerts };
}
