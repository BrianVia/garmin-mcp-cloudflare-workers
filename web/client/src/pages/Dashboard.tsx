import { useState } from "preact/hooks";
import { useApi } from "../lib/hooks";
import { useQueryState } from "../lib/useQueryState";
import { formatDate, formatDistanceKm, formatDuration, formatMinutes, round } from "../lib/format";
import { readings, todayET, validDay, type Activity, type DashboardData } from "../lib/flight";
import { Heading } from "../components/Heading";
import { Horizon } from "../components/Horizon";
import { Icon } from "../components/Icon";
import { Sparkline } from "../components/Sparkline";
import { SleepBar } from "../components/SleepBar";
import { MetricCard } from "../components/MetricCard";

export function Dashboard() {
  const [chosen, setDate] = useQueryState("date", todayET());
  const date = validDay(chosen) ? chosen : todayET();
  const [preview, setPreview] = useState("");
  const end = preview > date ? preview : date;
  const { data: current, previous, loading, error } = useApi<DashboardData>("/health/dashboard", { end });
  const { data: activities, previous: recent, error: activityError, loading: activityLoading } =
    useApi<Activity[]>("/activities", { end, limit: "14" });
  const data = current ?? (loading ? previous ?? null : null);
  const { day, sleep, hrv, training, battery, alerts, delta } = readings(data, preview || date);
  const level = training?.feedback_short?.replaceAll("_", " ");
  const label = level && level.length <= 18 ? level : training?.level;
  const last = (activities ?? (activityLoading ? recent : null))?.find(activity =>
    activity.date?.slice(0, 10) <= (preview || date));
  const age = current?.fitness_age;
  const link = (path: string) => path + "?date=" + date;
  const metrics = [
    { label: "Sleep", icon: "sleep", value: sleep?.sleep_hours != null ? formatMinutes(Math.round(sleep.sleep_hours*60)) : null,
      path: "/sleep", values: data?.sleep.map(s => s.sleep_hours) },
    { label: "HRV", icon: "pulse", value: hrv?.last_night, unit: "ms", path: "/heart-rate",
      values: data?.hrv.map(h => h.last_night) },
    { label: "Resting HR", icon: "heart", value: day?.resting_heart_rate, unit: "bpm", path: "/heart-rate",
      values: data?.daily.map(d => d.resting_heart_rate) },
    { label: "Stress", icon: "stress", value: day?.average_stress_level, unit: "/ 100", path: "/stress",
      values: data?.daily.map(d => d.average_stress_level) },
    { label: "Training load", icon: "load", value: day?.load_7d, unit: "7 days", path: "/training",
      values: data?.daily.map(d => d.load_7d) },
  ] as const;
  const complete = hrv?.last_night != null && hrv.baseline_low != null && sleep?.sleep_hours != null &&
    day?.average_stress_level != null && day.load_7d != null;
  const status = error ? "Garmin unavailable" : !data && loading ? "Reading Garmin" :
    !data || !(day || sleep || training || hrv || battery) ? "No data for this date" :
    complete ? "No active cautions" : "Partial readings";
  return (
    <main class="cockpit">
      <div class="glass">
        <Heading date={date} setDate={setDate} onPreview={setPreview} />
        <Horizon date={date} pulse={day?.last_hr ?? day?.avg_hr} average={day?.last_hr == null}
          battery={battery?.most_recent ?? day?.body_battery_most_recent}
          score={training?.score} delta={delta} level={label} />
        <div class={alerts.length ? "annunciator caution" : "annunciator"}>
          <div role="status">
            {alerts.length ? <>
              <span><Icon name="caution" />Master caution</span>
              {alerts.map(a => <a href={link(a.path)}>{a.label}<Icon name="next" size={14}/></a>)}
            </> : <span><Icon name={complete ? "check" : "info"} />{status}</span>}
          </div>
          <details class="manual">
            <summary><Icon name="info" size={16} />HUD guide</summary>
            <div>
              <b>Reading the horizon</b>
              <p>Higher readiness drops the horizon. A climb to the right means readiness improved since yesterday. Drag the dates to replay a day.</p>
              <p>The tapes show the last recorded readings. Each trace below covers up to 14 days. Training load sums seven days of activity load.</p>
              <p>Cautions flag overnight HRV below Garmin’s baseline, sleep under 7 hours, high stress (76+ or Garmin high) and Garmin load warnings. Missing data cannot trigger a light.</p>
            </div>
          </details>
        </div>
      </div>
      <section class="telemetry" aria-label="Vitals and 14-day traces">
        {metrics.map(m => <a href={link(m.path)}>
          <h2><Icon name={m.icon} />{m.label}</h2>
          <strong>{m.value ?? "—"}<small>{"unit" in m && m.unit}</small></strong>
          <Sparkline data={m.values?.filter(v => v != null) ?? []} color="var(--phosphor)" height={32} />
        </a>)}
      </section>
      <a class="last" href={last ? `/activities?date=${date}&id=${last.id}` : "/activities"}>
        <Icon name="run" size={27} />
        <div><h2>Last activity</h2><strong>{last?.name ?? last?.type ?? (activityError ? "Unavailable" : activityLoading ? "Reading…" : "No activity")}</strong></div>
        {last && <>
          <span>{formatDate(last.date.slice(0, 10))}</span>
          <span>{formatDistanceKm(last.distance_km)}</span>
          <span>{last.duration_min != null ? formatDuration(Math.round(last.duration_min * 60)) : "—"}</span>
          <span>{last.avg_hr ?? "—"} bpm</span>
        </>}
        <b>Activity detail<Icon name="arrow" /></b>
      </a>
      <div class="section-rule"><h2>Daily detail</h2><a href={link("/oura")}>Compare with Oura →</a></div>
      <div class="cards">
        <MetricCard label="Steps" value={day?.total_steps?.toLocaleString() ?? "—"} href="/trends?metric=steps"
          sub={day?.daily_step_goal ? "Goal " + day.daily_step_goal.toLocaleString() : ""} />
        <MetricCard label="Intensity" unit="min" href="/trends?metric=active_minutes"
          value={day ? (day.moderate_intensity_minutes ?? 0) + (day.vigorous_intensity_minutes ?? 0) : "—"}
          sub={day?.intensity_minutes_goal ? "Goal " + day.intensity_minutes_goal : ""} />
        <MetricCard label="Calories" value={round(day?.total_kilocalories,0)} unit="kcal" href="/trends?metric=calories"
          sub={day?.active_kilocalories != null ? round(day.active_kilocalories,0) + " active" : ""} />
        <MetricCard label="Fitness age" value={round(age?.fitness_age,0)} href={link("/training")}
          sub={age ? "Actual " + age.chronological_age : ""} />
        <MetricCard label="SpO₂" value={round(day?.average_spo2)} unit="%" href="/trends?metric=spo2" />
        <MetricCard label="Floors" value={round(day?.floors_ascended,0)} href="/trends?metric=floors">
          <Sparkline data={data?.daily.map(d => d.floors_ascended).filter(Number.isFinite) ?? []} color="var(--teal)" />
        </MetricCard>
        <MetricCard label="Sleep stages" value={round(sleep?.deep_min,0)} unit="min deep" href={link("/sleep")}
          sub={sleep ? round(sleep.rem_min,0) + " min REM" : ""}>
          {sleep && <SleepBar deep={sleep.deep_min} light={sleep.light_min} rem={sleep.rem_min} awake={sleep.awake_min} />}
        </MetricCard>
        <MetricCard label="Battery high" value={battery?.highest ?? day?.body_battery_highest ?? "—"} href={link("/stress")}
          sub={battery ? `Wake ${battery.at_wake ?? "—"} · +${battery.charged ?? "—"}/−${battery.drained ?? "—"}` : ""}>
          <Sparkline data={data?.body_battery.map(b => b.highest).filter(Number.isFinite) ?? []} color="var(--teal)" />
        </MetricCard>
      </div>
    </main>
  );
}
