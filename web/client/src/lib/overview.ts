interface DailyRow {
  calendar_date: string;
  total_steps: number;
  daily_step_goal: number;
  resting_heart_rate: number;
  average_stress_level: number;
  body_battery_highest: number;
  body_battery_lowest: number;
  body_battery_charged: number;
  body_battery_drained: number;
  body_battery_most_recent: number;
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
  average_spo2: number;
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
  feedback_short: string;
  recovery_time: number;
}

interface HrvRow {
  calendar_date: string;
  weekly_avg: number;
  last_night_avg: number;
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
  night: { sleep_start_local: number; sleep_end_local: number } | null;
  sync: { sync_date: string } | null;
  load: { calendar_date: string; total: number | null }[];
  daily: DailyRow[];
  sleep: SleepRow[];
  training: TrainingRow[];
  hrv: HrvRow[];
  fitness_age: { chronological_age: number; fitness_age: number } | null;
  body_battery: BatteryRow[];
}


export function readings(data: DashboardData, day: string) {
  const matches = (row: { calendar_date: string }) => row.calendar_date === day;
  const daily = data.daily.find(matches);
  const sleep = data.sleep.find(matches);
  const training = data.training.find(matches);
  const hrv = data.hrv.find(matches);
  const battery = data.body_battery.find(matches);
  return {
    daily, sleep, training, hrv, battery,
    current: battery?.most_recent ?? daily?.body_battery_most_recent,
    overnight: hrv?.last_night ?? hrv?.last_night_avg,
    oxygen: daily?.average_spo2 ?? sleep?.average_spo2,
  };
}
