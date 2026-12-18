import { useEffect, useRef, useState } from "preact/hooks";
import { addDays, localToday } from "../../../src/brief";
import { useApi } from "../lib/hooks";
import { useQueryState } from "../lib/useQueryState";
import { formatDateFull, formatDistanceKm, formatDuration, formatMinutes } from "../lib/format";
import { ActivityDetail } from "../components/ActivityDetail";
import { Icon } from "../components/Icon";
import { Oura } from "../components/Oura";
import { Ridge } from "../components/Ridge";
import { Sparkline } from "../components/Sparkline";

interface DailyRow {
  calendar_date: string;
  total_steps: number;
  body_battery_most_recent: number;
  load_7d: number | null;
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

interface Activity {
  id: number;
  name: string;
  type: string;
  date: string;
  duration_min: number;
  distance_km: number;
  avg_hr: number;
}

interface DashboardData {
  daily: DailyRow[];
  sleep: SleepRow[];
  training: TrainingRow[];
  hrv: HrvRow[];
  fitness_age: { chronological_age: number; fitness_age: number } | null;
  body_battery: BatteryRow[];
}

function readings(data: DashboardData, day: string) {
  const onDay = (row: { calendar_date: string }) => row.calendar_date === day;
  const daily = data.daily.find(onDay);
  const battery = data.body_battery.find(onDay);
  const sleep = data.sleep.find(onDay);
  const hrv = data.hrv.find(onDay);
  const readiness = data.training.find(onDay);
  return {
    day, daily, battery, sleep, hrv, readiness,
    scores: {
      readiness: readiness?.score,
      battery: battery?.most_recent ?? daily?.body_battery_most_recent,
      sleep: sleep?.sleep_hours,
      hrv: hrv?.last_night,
      heart: daily?.resting_heart_rate,
      stress: daily?.average_stress_level,
      training: daily?.load_7d,
    },
  };
}

type Metric = keyof ReturnType<typeof readings>["scores"];
const signals: { key: Exclude<Metric, "readiness">; name: string; unit?: string; color: string; href: string }[] = [
  { key: "battery", name: "Body Battery", color: "teal", href: "/stress" },
  { key: "sleep", name: "Sleep", color: "indigo", href: "/sleep" },
  { key: "hrv", name: "HRV", unit: "ms", color: "cyan", href: "/trends?metric=hrv" },
  { key: "heart", name: "Resting HR", unit: "bpm", color: "coral", href: "/heart-rate" },
  { key: "stress", name: "Stress", color: "amber", href: "/stress" },
  { key: "training", name: "Training load", unit: "7d", color: "violet", href: "/training" },
];

function pretty(value?: string) {
  return value && value[0] + value.slice(1).toLowerCase().replaceAll("_", " ");
}

function display(key: Metric, value?: number | null) {
  if (value == null) return "—";
  return key === "sleep" ? formatMinutes(Math.round(value * 60)) : Math.round(value);
}

function Activity({ activity, open }: { activity: Activity; open: () => void }) {
  return <button class="recent gaze" onClick={open}>
    <span class="runner"><Icon name="activity" size={28} /></span>
    <span class="activity-name"><small>Last activity · {formatDateFull(activity.date.slice(0, 10))}</small>
      <strong>{activity.name || pretty(activity.type)}</strong></span>
    <span><small>Distance</small>{formatDistanceKm(activity.distance_km)}</span>
    <span><small>Duration</small>{activity.duration_min != null ? formatDuration(activity.duration_min * 60) : "—"}</span>
    <span><small>Avg HR</small>{activity.avg_hr ?? "—"} bpm</span>
    <Icon name="next" size={18} />
  </button>;
}

export function Dashboard() {
  const [selected, setDate] = useQueryState("date");
  const today = localToday();
  const day = /^\d{4}-\d\d-\d\d$/.test(selected) && selected >= "1000-01-01" && selected <= today
    && Number.isFinite(Date.parse(selected)) && addDays(selected, 0) === selected ? selected : today;
  const dateLabel = day === today ? "Today, " + formatDateFull(day).split(", ")[1] :
    day.slice(0, 4) === today.slice(0, 4) ? formatDateFull(day) : day;
  const { data, error } = useApi<DashboardData>("/health/dashboard", { date: day });
  const { data: activities, error: activityError } = useApi<Activity[]>("/activities", { end: day, limit: "1" });
  const [panel, setPanel] = useState<Metric | "activity" | "stats" | "oura" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!panel) return;
    dialog.current?.showModal();
    const close = () => dialog.current?.close();
    window.addEventListener("pagehide", close);
    return () => window.removeEventListener("pagehide", close);
  }, [panel]);
  const pick = (value: string) => setDate(value === today ? "" : value);

  const week = data ? Array.from({ length: 7 }, (_, i) => readings(data, addDays(day, i - 6))) : [];
  const current = week.at(-1);
  const { daily, battery, sleep, hrv, readiness, scores } = current ?? {};
  const activity = activities?.[0];
  const metric = signals.find(s => s.key === panel);
  const title = panel === "activity" ? activity?.name : panel === "oura" ? "Garmin & Oura" :
    panel === "stats" ? "All stats" : metric?.name ?? "Training readiness";
  const activeMetric = panel === "readiness" ? "readiness" : metric?.key;
  const url = metric?.href ?? "/training";
  const detail = ["/heart-rate", "/sleep", "/stress"].includes(url) ? url + "?date=" + day : url;
  const series = (key: Metric) => {
    const values = week.map(row => row.scores[key]);
    return values.every(value => value != null) ? values : [];
  };
  const stats = [
    ["Steps", daily?.total_steps?.toLocaleString(), "steps"],
    ["Step goal", daily?.daily_step_goal?.toLocaleString(), "steps"],
    ["Intensity minutes", daily && (daily.moderate_intensity_minutes || 0) + (daily.vigorous_intensity_minutes || 0), "active_minutes"],
    ["Intensity goal", daily?.intensity_minutes_goal, "active_minutes"],
    ["Total calories", daily?.total_kilocalories?.toFixed(0), "calories"],
    ["Active calories", daily?.active_kilocalories?.toFixed(0), "calories"],
    ["SpO₂ (%)", daily?.average_spo2?.toFixed(1), "spo2"],
    ["Floors", daily?.floors_ascended?.toFixed(0), "floors"],
    ["Fitness age", data?.fitness_age?.fitness_age?.toFixed(1)],
    ["Actual age", data?.fitness_age?.chronological_age],
  ];
  const context = {
    readiness: [pretty(readiness?.feedback_short), readiness?.recovery_time != null && `${readiness.recovery_time}h recovery`],
    battery: [`Peak ${battery?.highest ?? daily?.body_battery_highest ?? "—"}`, `Wake ${battery?.at_wake ?? daily?.body_battery_at_wake ?? "—"}`,
      `Charged +${battery?.charged ?? daily?.body_battery_charged ?? "—"}`, `Drained −${battery?.drained ?? daily?.body_battery_drained ?? "—"}`],
    sleep: [`Deep ${formatMinutes(sleep?.deep_min)}`, `REM ${formatMinutes(sleep?.rem_min)}`],
    hrv: ["Overnight", pretty(hrv?.status), hrv?.baseline_low != null && `Baseline ${hrv.baseline_low}–${hrv.baseline_upper} ms`],
    heart: ["Daily resting heart rate"],
    stress: ["Low", "Medium", "High"].map((label, i) => {
      const seconds = [daily?.low_stress_seconds, daily?.medium_stress_seconds, daily?.high_stress_seconds][i];
      return seconds == null ? "" : `${label} ${formatMinutes(Math.round(seconds / 60))}`;
    }),
    training: ["Sum of recorded activity loads over seven days"],
  };

  return <>
    <div class="dates glass">
      <button aria-label="Previous day" disabled={day === "1000-01-01"} onClick={() => pick(addDays(day, -1))}><Icon name="back" size={17}/></button>
      <label><Icon name="date" size={17} />{dateLabel}
        <input aria-label="Choose date" type="date" value={day} max={today} min="1000-01-01"
          onChange={e => { if (e.currentTarget.value) pick(e.currentTarget.value); }} />
      </label>
      <button aria-label="Next day" disabled={day === today} onClick={() => pick(addDays(day, 1))}><Icon name="next" size={17} /></button>
      {day !== today && <button class="return" onClick={() => pick(today)}>Today</button>}
    </div>
    <button class="oura glass" onClick={() => setPanel("oura")}><Icon name="lock" size={15}/> Oura</button>
    <section class="window glass" aria-label="Daily overview">
      {current && scores ? <>
        <div class="skyline">
          <button class="readiness gaze" onClick={() => setPanel("readiness")}>
            <span class="heading">Training readiness <Icon name="next" size={16} /></span>
            <span class="score">{display("readiness", scores.readiness)}<small>/ 100</small></span>
            <span class="feedback">{readiness?.level && <b class={readiness.score >= 75 ? "good" : ""}>{pretty(readiness.level)}</b>}
              {scores.readiness == null ? "No score for this date" : pretty(readiness?.feedback_short)}</span>
          </button>
          <Ridge key={day} week={week.map(r => ({ day: r.day, value: r.scores.readiness }))} pick={pick} />
        </div>
        <div class="signals">
          {signals.map(({key, name, color, unit}) =>
            <button class="signal gaze" key={key} style={{ "--tone": `var(--${color})` }} onClick={() => setPanel(key)}>
              <span><Icon name={key} size={18}/>{name}</span>
              <strong>{display(key, scores[key])}{unit && <small>{unit}</small>}</strong>
              <Sparkline data={series(key)} color="var(--tone)" />
            </button>
          )}
        </div>
        <div class="bottom">
          {activity ? <Activity activity={activity} open={() => setPanel("activity")} /> :
            <span>{activityError ? "Activity unavailable" : activities ? "No previous activity" : "Loading activity…"}</span>}
          <button class="all" aria-label="All stats" onClick={() => setPanel("stats")}><Icon name="more" size={18} /> All stats</button>
        </div>
      </> : <div class="loading" role="status">{error ? "Garmin data unavailable" : "Loading Garmin…"}</div>}
    </section>
    <dialog ref={dialog} class="glass" aria-labelledby="detail-title" onClose={() => setPanel(null)}
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <div class="detail">
        <button class="round close" aria-label="Close detail" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        <p>{formatDateFull(panel === "activity" && activity ? activity.date.slice(0, 10) : day)}</p><h2 id="detail-title">{title}</h2>
        {panel === "activity" && activity && <ActivityDetail id={activity.id} />}
        {panel === "oura" && <Oura key={day} day={day} sleep={scores?.sleep} hrv={scores?.hrv} resting={scores?.heart} />}
        {panel === "stats" && <div class="pairs">{stats.map(([name, value, link]) =>
          <div key={name}>{link ? <a href={`/trends?metric=${link}`}>{name} ›</a> : name}<strong>{value ?? "—"}</strong></div>
        )}</div>}
        {activeMetric && scores && <div class="metric-detail" style={{ "--tone": `var(--${metric?.color ?? "teal"})` }}>
          <strong>{display(activeMetric, scores[activeMetric])} {metric?.unit}</strong>
          <p>{context[activeMetric].filter(Boolean).join(" · ")}</p>
          <Sparkline data={series(activeMetric)} color="var(--tone)" />
          <div class="days">{week.map(r => <span>{formatDateFull(r.day).split(",")[0]}<b>{display(activeMetric, r.scores[activeMetric])}</b></span>)}</div>
          <a class="primary" href={detail}>Explore {title?.toLowerCase()} <Icon name="next" size={16}/></a>
        </div>}
      </div>
    </dialog>
  </>;
}
