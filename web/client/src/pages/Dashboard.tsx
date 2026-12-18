import { useEffect, useState } from "preact/hooks";
import { useQueryState } from "../lib/useQueryState";
import { Oura } from "../components/Oura";
import { Readiness } from "../components/Readiness";
import { useApi } from "../lib/hooks";
import { round, formatDate, formatDistanceKm, formatMinutes } from "../lib/format";
import { MetricCard } from "../components/MetricCard";
import { Sparkline } from "../components/Sparkline";
import { SleepBar } from "../components/SleepBar";
import { ActivityDetail } from "../components/ActivityDetail";

interface DailyRow {
  calendar_date: string;
  total_steps: number;
  daily_step_goal: number;
  resting_heart_rate: number;
  average_stress_level: number;
  body_battery_most_recent: number;
  body_battery_highest: number;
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
  sleep_history_factor_percent: number | null;
  hrv_factor_percent: number | null;
  stress_history_factor_percent: number | null;
  acwr_factor_percent: number | null;
}

interface HrvRow {
  calendar_date: string;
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
  load: { calendar_date: string; load: number }[];
  daily: DailyRow[];
  sleep: SleepRow[];
  training: TrainingRow[];
  hrv: HrvRow[];
  fitness_age: { chronological_age: number; fitness_age: number } | null;
  body_battery: BatteryRow[];
}

function StressBar({ low, med, high }: { low: number; med: number; high: number }) {
  const total = low + med + high;
  if (!total) return null;
  const pct = (v: number) => `${((v / total) * 100).toFixed(0)}%`;
  return (
    <div style="display:flex;height:6px;border-radius:2px;overflow:hidden;gap:1px;margin-top:0.5rem;background:var(--ink-raised)">
      <div style={`width:${pct(low)};background:var(--mint)`} title={`Low: ${Math.round(low / 60)}m`} />
      <div style={`width:${pct(med)};background:var(--amber)`} title={`Med: ${Math.round(med / 60)}m`} />
      <div style={`width:${pct(high)};background:var(--coral)`} title={`High: ${Math.round(high / 60)}m`} />
    </div>
  );
}

function ProgressArc({ value, goal, color }: { value: number; goal: number; color: string }) {
  const pct = Math.min((value / goal) * 100, 100);
  const r = 22;
  return (
    <svg width="56" height="56" style="margin-top:0.5rem" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--border-strong)" stroke-width="3" />
      <circle
        cx="28" cy="28" r={r} fill="none" stroke={color} stroke-width="3"
        class="charge" pathLength="100" stroke-dasharray="100" stroke-dashoffset={100 - pct}
        stroke-linecap="round" transform="rotate(-90 28 28)"
      />
      <text x="28" y="28" text-anchor="middle" dominant-baseline="central"
        fill="var(--text-bright)" font-size="12" font-family="var(--font)" font-weight="700"
        letter-spacing="-0.02em">
        {Math.round(pct)}%
      </text>
    </svg>
  );
}

function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}

export function Dashboard() {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [selected, setDate] = useQueryState("date");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(selected) && selected <= today && Number.isFinite(Date.parse(selected)) && shift(selected, 0) === selected ? selected : today;
  const { data: dash, loading, error } = useApi<DashboardData>("/health/dashboard", { end: date });
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const lastDay = dash?.daily.at(-1)?.calendar_date;
  useEffect(() => {
    if (!selected && lastDay && lastDay < today && !dash?.sleep.some((s) => s.calendar_date === today)) {
      setDate(lastDay);
    }
  }, [lastDay, selected, today]);
  const { data: activities } = useApi<Activity[]>("/activities", { limit: "6", end: date });
  const latest = dash?.daily.find((d) => d.calendar_date === date);
  const sleep = dash?.sleep.find((d) => d.calendar_date === date);
  const training = dash?.training.find((d) => d.calendar_date === date);
  const hrv = dash?.hrv.find((d) => d.calendar_date === date);
  const battery = dash?.body_battery.find((d) => d.calendar_date === date);
  const energy = battery?.most_recent ?? latest?.body_battery_most_recent;
  const fa = dash?.fitness_age;
  const last = activities?.[0];
  const intensityMin = (latest?.moderate_intensity_minutes || 0) + (latest?.vigorous_intensity_minutes || 0);
  const intensityGoal = latest?.intensity_minutes_goal || 150;
  const load = dash?.load ?? [];
  const history = dash?.daily.slice().reverse() ?? [];
  const maxLoad = Math.max(1, ...load.map((d) => d.load));
  const pick = (day: string) => {
    setExpandedId(null);
    setDate(day);
  };

  return (
    <div>
      <div class="page-header overview-head">
        <div>
          <div class="eyebrow">Garmin · {date === today ? "Today" : "History"}</div>
          <h1>Daily overview</h1>
        </div>
        <div class="dates">
          <button aria-label="Previous day" onClick={() => pick(shift(date, -1))}>‹</button>
          <input aria-label="Overview date (ET)" type="date" value={date} max={today}
            onChange={(e) => pick(e.currentTarget.value)} />
          <button aria-label="Next day" disabled={date >= today} onClick={() => pick(shift(date, 1))}>›</button>
          <button disabled={date === today} onClick={() => pick(today)}>Today</button>
        </div>
      </div>

      {error && <p role="alert">Garmin unavailable. Try again later.</p>}
      {!loading && !error && !latest && <p role="status">No Garmin daily summary for this date.</p>}
      <section class="instruments" aria-label="Daily signals" aria-busy={loading}
        style={{ "--pulse": latest?.resting_heart_rate ? `${60 / latest.resting_heart_rate}s` : "3s" }}>
        <a href={`/training?end=${date}`} class="readiness">
          <Readiness score={training?.score} level={training?.level} rings={[
            { label: "Body Battery", color: "var(--teal)", percent: energy },
            { label: "Sleep history", color: "var(--color-sleep)", percent: training?.sleep_history_factor_percent },
            { label: "HRV factor", color: "var(--color-hrv)", percent: training?.hrv_factor_percent },
            { label: "Stress history", color: "var(--amber)", percent: training?.stress_history_factor_percent },
            { label: "Load factor", color: "var(--slate)", percent: training?.acwr_factor_percent },
          ]} />
          <div class="feedback">
            {training?.feedback_short?.replaceAll("_", " ").toLowerCase() || "Training readiness"}
            {training?.recovery_time != null && <span>Recovery {Math.round(training.recovery_time)}h</span>}
          </div>
        </a>
        <MetricCard label="Sleep" icon="sleep" color="var(--color-sleep)" href={`/sleep?date=${date}&end=${date}`}
          value={sleep?.sleep_hours == null ? "—" : formatMinutes(Math.round(sleep.sleep_hours * 60))}
          sub={sleep ? `Deep ${sleep.deep_min ?? "—"}m · REM ${sleep.rem_min ?? "—"}m` : "No sleep data"}>
          {sleep && <SleepBar deep={sleep.deep_min} light={sleep.light_min} rem={sleep.rem_min} awake={sleep.awake_min} />}
        </MetricCard>
        <MetricCard label="Overnight HRV" icon="hrv" color="var(--color-hrv)" href="/trends?metric=hrv"
          value={hrv?.last_night ?? "—"} unit="ms"
          sub={hrv ? `${hrv.status?.toLowerCase() ?? ""} · baseline ${hrv.baseline_low ?? "—"}–${hrv.baseline_upper ?? "—"}` : "No overnight data"}>
          <Sparkline data={dash?.hrv.map((h) => h.last_night).filter(Number.isFinite) ?? []} color="var(--color-hrv)" />
        </MetricCard>
        <MetricCard label="Resting HR" icon="heart" color="var(--color-hr)" href={`/heart-rate?date=${date}&end=${date}`}
          value={latest?.resting_heart_rate ?? "—"} unit="bpm"
          sub={sleep?.average_hr_sleep ? `Sleep average ${Math.round(sleep.average_hr_sleep)} bpm` : "Daily resting rate"}>
          <Sparkline data={dash?.daily.map((d) => d.resting_heart_rate).filter(Number.isFinite) ?? []} color="var(--color-hr)" />
        </MetricCard>
        <MetricCard label="Body Battery" icon="battery" color="var(--teal)" href={`/stress?date=${date}&end=${date}`}
          value={energy ?? "—"} sub={`Wake ${battery?.at_wake ?? latest?.body_battery_at_wake ?? "—"} · High ${battery?.highest ?? latest?.body_battery_highest ?? "—"}`}>
          <div class="meter"><div style={{ width: `${energy ?? 0}%` }} /></div>
          {battery && <div class="sub">+{battery.charged} / −{battery.drained}</div>}
        </MetricCard>
        <MetricCard label="Stress" icon="stress" color="var(--amber)" href={`/stress?date=${date}&end=${date}`}
          value={latest?.average_stress_level ?? "—"} sub="Daily average">
          <Sparkline data={dash?.daily.map((d) => d.average_stress_level).filter(Number.isFinite) ?? []} color="var(--amber)" />
          {latest && <StressBar low={latest.low_stress_seconds} med={latest.medium_stress_seconds} high={latest.high_stress_seconds} />}
        </MetricCard>
        <MetricCard label="Training load" icon="training" color="var(--slate)" href={`/activities?end=${date}`}
          value={load.length ? load.reduce((sum, d) => sum + d.load, 0) : "—"} sub="Last 7 days">
          <div class="load-bars">
            {Array.from({ length: 7 }, (_, i) => {
              const day = shift(date, i - 6);
              const value = load.find((d) => d.calendar_date === day)?.load;
              return <span key={day} title={`${formatDate(day)} · ${value ?? "—"}`} style={{ height: `${(value ?? 0) / maxLoad * 100}%` }} />;
            })}
          </div>
        </MetricCard>
      </section>
      {latest && (
        <div class="telemetry">
          <span class="eyebrow">Telemetry</span>
          <section aria-label="Daily telemetry">
            <div style={{ "--duration": `${history.length * 18}s` }}>
              {[...history, ...history].map((day, i) => (
                <span key={i} aria-hidden={i >= history.length}>
                  <b>{formatDate(day.calendar_date)}</b>
                  Steps <strong>{day.total_steps?.toLocaleString() ?? "—"}</strong>
                  SpO₂ <strong>{round(day.average_spo2)}%</strong>
                  Energy <strong>{day.total_kilocalories?.toLocaleString() ?? "—"} kcal</strong>
                  Floors <strong>{day.floors_ascended ?? "—"}</strong>
                </span>
              ))}
            </div>
          </section>
        </div>
      )}
      <div class="activity-strip">
        <a class="panel" href={last ? `/activities?id=${last.id}&end=${date}` : "/activities"}>
          <div>
            <div class="label">Last activity {last && `· ${formatDate(last.date.slice(0, 10))}`}</div>
            <strong>{last?.name || last?.type || "—"}</strong>
          </div>
          {last && <p>{formatMinutes(last.duration_min)} · {formatDistanceKm(last.distance_km)}</p>}
        </a>
        <Oura date={date} sleep={sleep?.sleep_hours} hrv={hrv?.last_night} resting={latest?.resting_heart_rate} />
      </div>

      <div class="section-rule">
        <h2>Daily totals</h2>
        <span>14-day trends</span>
      </div>
      <div class="cards">
        <MetricCard
          label="Steps"
          value={latest?.total_steps?.toLocaleString() ?? "--"}
          color="var(--mint)"
          href="/trends?metric=steps"
          sub={latest?.daily_step_goal ? `goal ${latest.daily_step_goal.toLocaleString()}` : ""}
        >
          {latest?.daily_step_goal && (
            <ProgressArc value={latest.total_steps || 0} goal={latest.daily_step_goal} color="var(--mint)" />
          )}
        </MetricCard>

        <MetricCard
          label="Intensity"
          value={latest ? intensityMin : "—"}
          unit="min"
          color="var(--coral)"
          href="/trends?metric=active_minutes"
          sub={latest ? `goal ${intensityGoal}` : ""}
        >
          {latest && <ProgressArc value={intensityMin} goal={intensityGoal} color="var(--coral)" />}
        </MetricCard>

        <MetricCard
          label="Calories"
          value={latest?.total_kilocalories ? Math.round(latest.total_kilocalories).toLocaleString() : "--"}
          unit="kcal"
          color="var(--amber)"
          href="/trends?metric=calories"
          sub={latest?.active_kilocalories ? `active ${Math.round(latest.active_kilocalories)}` : ""}
        />

        {fa && (
          <MetricCard
            label="Fitness Age"
            value={round(fa.fitness_age, 0)}
            color="var(--teal)"
            href="/training"
            sub={`actual ${fa.chronological_age}`}
          />
        )}

        <MetricCard
          label="SpO₂"
          value={latest?.average_spo2 != null ? round(latest.average_spo2) : "--"}
          unit="%"
          color="var(--slate)"
          href="/trends?metric=spo2"
        />

        <MetricCard
          label="Floors"
          value={latest?.floors_ascended != null ? round(latest.floors_ascended, 0) : "--"}
          color="var(--mint)"
          href="/trends?metric=floors"
        >
          <Sparkline
            data={dash?.daily.map((d) => d.floors_ascended).filter(Number.isFinite) ?? []}
            color="var(--mint)"
          />
        </MetricCard>
      </div>

      <div class="section-rule">
        <h2>Recent activities</h2>
        <a href="/activities">View all ↗</a>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Activity</th>
              <th>Type</th>
              <th>Duration</th>
              <th>Distance</th>
              <th>Avg HR</th>
            </tr>
          </thead>
          <tbody>
            {activities?.map((a) => (
              <>
                <tr
                  key={a.id}
                  onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                  style="cursor:pointer"
                >
                  <td>{formatDate(a.date?.slice(0, 10) ?? "")}</td>
                  <td><button class="row-action" aria-expanded={expandedId === a.id}>{a.name || a.type}</button></td>
                  <td><span class="badge badge-blue">{a.type}</span></td>
                  <td>{a.duration_min ? `${Math.round(a.duration_min)}m` : "--"}</td>
                  <td>{a.distance_km ? formatDistanceKm(a.distance_km) : "--"}</td>
                  <td>{a.avg_hr ? `${Math.round(a.avg_hr)} bpm` : "--"}</td>
                </tr>
                {expandedId === a.id && (
                  <tr key={`${a.id}-detail`}>
                    <td colspan={6} style="padding:0;background:var(--bg)">
                      <ActivityDetail id={a.id} />
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
