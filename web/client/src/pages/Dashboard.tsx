import { useMemo } from "preact/hooks";
import { useApi } from "../lib/hooks";
import { formatDate, formatDistanceKm, formatMinutes } from "../lib/format";
import { display, readings, type DashboardData, type Metric } from "../lib/signals";
import { useDay } from "../components/Day";
import { Orbits } from "../components/Orbits";
import type { Activity } from "./Activities";

function ReadinessChart({ metric, change }: { metric: Metric; change: (date: string) => void }) {
  const { history } = metric;
  return (
    <section class="track">
      <div class="track-head"><h2>Readiness history</h2><span>14 days</span></div>
      <div class="trend">
        <svg viewBox="0 0 1300 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="horizon" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stop-color="#ffbd76" stop-opacity=".27"/>
              <stop offset="1" stop-color="#ffbd76" stop-opacity="0"/>
            </linearGradient>
          </defs>
          {history.map(({ value }, i) => {
            const next = history[i + 1]?.value;
            if (value == null || next == null) return null;
            const line = `M${i*100} ${100-value} c42 0 58 ${value-next} 100 ${value-next}`;
            return <g key={i}>
              <path d={line + `V100h-100Z`} fill="url(#horizon)"/>
              <path d={line} fill="none" stroke="#eab57a" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
            </g>;
          })}
        </svg>
        {history.map(({ day, value }, i) =>
          <button key={day} onClick={() => change(day)} aria-label={formatDate(day) + " readiness " + display(value)}
            style={{ left: i / 13 * 100 + "%" }}>
            <b class={value == null ? "missing" : ""} style={{ bottom: (value ?? 0) + "%" }}>{display(value)}</b>
            <span>{formatDate(day)}</span>
          </button>
        )}
      </div>
    </section>
  );
}

function LastActivity({ date }: { date: string }) {
  const { data, loading, error } = useApi<Activity[]>("/activities", { limit: "1", end: date });
  const a = data?.[0];
  return (
    <a class="last" href={a ? "/activities?end=" + date + "&id=" + a.id : "/activities"}>
      <div class="micro">Last activity <span>↗</span></div>
      {a ? <>
        <strong>{a.name || a.type}</strong>
        <p>{[formatDate(a.date.slice(0, 10)), a.distance_km ? formatDistanceKm(a.distance_km) : "", formatMinutes(a.duration_min)].filter(Boolean).join("  ·  ")}</p>
      </> : <p>{loading ? "Loading…" : error ? "Unavailable" : "No activities yet"}</p>}
    </a>
  );
}

export function Dashboard() {
  const { date, picker, change } = useDay();
  const { data, loading, error } = useApi<DashboardData>("/health/dashboard", { end: date });
  const signals = useMemo(() => data && readings(data, date), [data, date]);
  if (!signals || loading || error) return <main>{picker}<div class="loading" role="status">{error ? "Garmin data unavailable" : "Loading Garmin data"}</div></main>;
  const { current, readiness, energy, planets } = signals;
  const { daily, training, battery, hrv, sleep } = current;
  const fa = data?.fitness_age;
  const intensity = daily && (daily.moderate_intensity_minutes != null || daily.vigorous_intensity_minutes != null)
    ? (daily.moderate_intensity_minutes ?? 0) + (daily.vigorous_intensity_minutes ?? 0) : null;
  const feedback = (training?.feedback_short || training?.level || "").replaceAll("_", " ").toLowerCase();
  const delta = readiness.mean != null && readiness.value != null ? Math.round(readiness.value - readiness.mean) : null;
  const wake = battery?.at_wake ?? daily?.body_battery_at_wake;
  const high = battery?.highest ?? daily?.body_battery_highest;
  const charged = battery?.charged ?? daily?.body_battery_charged;
  const drained = battery?.drained ?? daily?.body_battery_drained;

  return (
    <main class="overview">
      <div class="system">
        <div class="summary">
          {picker}
          <a class="readiness" href={readiness.href}>
            <h1 class="micro">Training readiness <span>↗</span></h1>
            <div class="score">{display(readiness.value)}<small>/ 100</small></div>
            <strong>{feedback || (readiness.value == null ? "Awaiting data" : "Readiness")}</strong>
            {delta != null && <p>{delta > 0 ? "+" : ""}{delta} pts vs. prior 7-day average</p>}
          </a>
          <a href={energy.href} class="energy">
            <div class="row-between"><span>Body Battery</span><strong>{display(energy.value)}</strong></div>
            <div class="meter"><i style={{ width: (energy.value ?? 0) + "%" }}/></div>
            <p title="At wake · charged · drained">{[wake != null && "Wake " + wake, charged != null && "+" + charged, drained != null && "−" + drained].filter(Boolean).join("  ·  ")}</p>
          </a>
        </div>
        <Orbits planets={planets}/>
        <LastActivity key={date} date={date}/>
      </div>
      <ReadinessChart metric={readiness} change={change} />
      <section class="more">
        <h2>Daily readings</h2>
        <div class="readings">
          {[
            ["Steps", display(daily?.total_steps ?? null), daily?.daily_step_goal ? "Goal " + display(daily.daily_step_goal) : "", "/trends?metric=steps"],
            ["Intensity", display(intensity, "min"), daily?.intensity_minutes_goal ? "Goal " + daily.intensity_minutes_goal + " min" : "", "/trends?metric=active_minutes"],
            ["Calories", display(daily?.total_kilocalories ?? null, "kcal"), daily?.active_kilocalories != null ? display(daily.active_kilocalories) + " active" : "", "/trends?metric=calories"],
            ["SpO₂", display(daily?.average_spo2 ?? null, "%"), "Daily average", "/trends?metric=spo2"],
            ["Floors", display(daily?.floors_ascended ?? null), "Ascended", "/trends?metric=floors"],
            ["Fitness age", display(fa?.fitness_age ?? null), fa ? "Actual " + fa.chronological_age : "", "/training"],
            ["Peak battery", display(high ?? null), "Daily high", energy.href],
            ["Sleep", display(current.sleepHours ?? null, "h"), sleep ? "Deep " + display(sleep.deep_min) + "m · REM " + display(sleep.rem_min) + "m" : "", planets[0]!.href],
            ["Overnight HRV", display(current.variability ?? null, "ms"), hrv?.baseline_low != null ? hrv.baseline_low + "–" + hrv.baseline_upper + " · " + (hrv.status ?? "") : "", planets[1]!.href],
          ].map(([name, value, sub, href]) => <a key={name} href={href}><span>{name} ↗</span><strong>{value}</strong><small>{sub}</small></a>)}
        </div>
      </section>
    </main>
  );
}
