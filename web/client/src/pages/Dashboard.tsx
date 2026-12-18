import { useState } from "preact/hooks";
import { useApi } from "../lib/hooks";
import { formatDate, formatDistanceKm, formatDuration, formatMinutes, round } from "../lib/format";
import { alerts, timeET, type Sample } from "../lib/monitor";
import { readings, type DashboardData } from "../lib/overview";
import { Icon, type SymbolName } from "../components/Icon";
import { useDate } from "../components/DateControl";
import { Replay } from "../components/Replay";
import { Sparkline } from "../components/Sparkline";
import { ActivityDetail } from "../components/ActivityDetail";
import type { Activity } from "./Activities";
import { addDays, localToday } from "../../../src/brief";

export function Dashboard() {
  const { day, controls } = useDate();
  return <main>
    <div class="toolbar">
      <h1>Brian Via <span><Icon name="signal" size={15} />Garmin</span></h1>
      {controls}
    </div>
    <Monitor key={day} day={day} />
  </main>;
}

function Monitor({ day }: { day: string }) {
  const [selected, setSelected] = useState<Activity | null>(null);
  const overview = useApi<DashboardData>("/health/dashboard", { date: day });
  const heart = useApi<{ heart_rate: Sample[] }>(`/health/heart-rate/${day}`);
  const recovery = useApi<{ stress: Sample[]; body_battery: Sample[] }>(`/health/stress/${day}`);
  const activities = useApi<Activity[]>("/activities", { end: day, limit: "6" });
  const data = overview.data;
  if (overview.loading || heart.loading || recovery.loading || activities.loading)
    return <div class="loading">Loading telemetry…</div>;
  if (!data) return <div class="loading">Garmin overview unavailable. Try reloading.</div>;

  const { daily, sleep, training, hrv, battery, current, overnight, oxygen } = readings(data, day);
  const rules = alerts(training?.score, current, daily?.average_stress_level, hrv?.status);
  const count = rules.filter(r => r.active).length;
  const stress = daily?.average_stress_level;
  const resting = daily?.resting_heart_rate;
  const load = data.load.filter(r => r.total != null);
  const dayLoad = Array.from({ length: 14 }, (_, i) => load.find(r => r.calendar_date === addDays(day, i - 13))?.total ?? 0);
  const high = battery?.highest ?? daily?.body_battery_highest;
  const sync = data.sync?.sync_date && Date.parse(data.sync.sync_date);
  const stale = sync && Date.now() - sync > 7200000;
  const latest = activities.data?.[0];
  const indicators: [SymbolName, string, string | number, string, number[], string, string][] = [
    ["sleep", "Sleep", sleep?.sleep_hours == null ? "Pending" : formatMinutes(Math.round(sleep.sleep_hours * 60)), "",
      data.sleep.map(r => r.sleep_hours), "var(--violet)", "/sleep?date=" + day],
    ["pulse", "HRV", overnight ?? "—", "ms", data.hrv.map(r => r.last_night ?? r.last_night_avg), "var(--cyan)", "/trends?metric=hrv"],
    ["heart", "Resting HR", resting ?? "—", "bpm", data.daily.map(r => r.resting_heart_rate), "var(--mint)", "/heart-rate?date=" + day],
    ["oxygen", daily?.average_spo2 == null && oxygen != null ? "Sleep SpO₂" : "SpO₂", oxygen == null ? "—" : round(oxygen, 0), "%",
      daily?.average_spo2 == null ? data.sleep.map(r => r.average_spo2) : data.daily.map(r => r.average_spo2), "var(--cyan)", "/trends?metric=spo2"],
    ["load", "Training load", load.length ? Math.round(dayLoad.reduce((a, b) => a + b, 0)) : "—", "14d", dayLoad, "var(--amber)", "/training?date=" + day],
  ];
  return <>
    <div class="wall">
      <Replay day={day} channels={[
        { name: "Heart rate", icon: "heart", color: "var(--mint)", href: "/heart-rate?date=" + day, unit: "bpm",
          points: heart.data?.heart_rate ?? [], summary: `Resting  ${resting ?? "—"}`, fallback: resting },
        { name: "Stress", icon: "stress", color: "var(--amber)", href: "/stress?date=" + day, unit: "/100",
          points: recovery.data?.stress ?? [], summary: `Day avg  ${stress ?? "—"}`, fallback: stress },
        { name: "Body Battery", icon: "battery", color: "var(--bone)", href: "/stress?date=" + day, unit: "/100",
          points: recovery.data?.body_battery ?? [], summary: `Latest  ${current ?? "—"}`, fallback: current },
      ]} />
      <aside class="module outlook">
        <a class={training && training.score < 25 ? "ready low" : "ready"} href={"/training?date=" + day}>
          <h2>Readiness <Icon name="arrow" size={14} /></h2>
          <div><strong>{training?.score ?? "—"}</strong> <small>/100</small></div>
          <p>{training?.feedback_short?.replaceAll("_", " ").toLowerCase() ?? training?.level ?? "Awaiting data"}</p>
        </a>
        <div class="trends-title">Daily vitals <span>14 days</span></div>
        {indicators.map(([icon, label, value, unit, points, color, href]) => (
          <a class="indicator" key={label} href={href} style={{ "--tone": color }}>
            <Icon name={icon} size={17} /><span>{label}</span>
            <b>{value} <small>{unit}</small></b>
            {icon === "load" ? <div class="sparkline load" aria-label="Daily training load">
              {points.map(n => <i style={{ height: Math.max(2, n * 100 / Math.max(...points, 1)) + "%" }} />)}
            </div> : <Sparkline data={points.filter(Number.isFinite)} height={27} color={color} />}
          </a>
        ))}
      </aside>
      <div class="module log">
        <div class="module-head"><h2><Icon name="log" />Mission log</h2>
          <details class={count ? "alarm" : ""}>
            <summary><Icon name="bell" size={15} />{count ? `${count} alert${count === 1 ? "" : "s"}` : daily ? "No alerts" : "Limits"}</summary>
            <div><h3>Daily limits</h3>{rules.map(r => <p class={r.active ? "alarm" : ""}>{r.active && "! "}{r.rule}</p>)}
              <small>Recorded Garmin summaries only. Missing values are skipped.</small></div>
          </details>
        </div>
        <div class="events">
          {data.night?.sleep_start_local && <a href={"/sleep?date=" + day}><time>{new Date(data.night.sleep_start_local).toISOString().slice(11,16)}</time>
            <Icon name="sleep" />Sleep started<small>{formatDate(new Date(data.night.sleep_start_local).toISOString().slice(0,10))}</small></a>}
          {data.night?.sleep_end_local && <a href={"/sleep?date=" + day}><time>{new Date(data.night.sleep_end_local).toISOString().slice(11,16)}</time>
            <Icon name="sun" />Wake up<small>{sleep?.sleep_hours != null && formatMinutes(Math.round(sleep.sleep_hours * 60))}</small></a>}
          {activities.data?.filter(a => a.date.startsWith(day)).reverse().map(a =>
            <button onClick={() => setSelected(a)} key={a.id}><time>{a.date.slice(11,16)}</time><Icon name="activity" />{a.name || a.type}<small>{formatMinutes(a.duration_min)}</small></button>)}
          {sync && localToday(new Date(sync)) === day && <div><time>{timeET(sync)}</time><Icon name="signal" />Garmin sync<small>{stale ? "Stale" : "OK"}</small></div>}
          {!data.night && !latest?.date.startsWith(day) && <p>No sleep or activity events</p>}
        </div>
      </div>
      <section class="module latest" id="last-activity">
        <div class="module-head"><h2><Icon name="activity" />Last activity</h2><a href="/activities">View all <Icon name="arrow" size={13} /></a></div>
        {latest ? <button class="workout" onClick={() => setSelected(latest)}>
          <div>{latest.name || latest.type}<small>{latest.date.startsWith(day) ? latest.date.slice(11,16) : formatDate(latest.date.slice(0,10))}</small></div>
          <div class="totals-bottom">
            <span>Distance<b>{formatDistanceKm(latest.distance_km)}</b></span>
            <span>Duration<b>{formatDuration(latest.duration_min * 60)}</b></span>
            <span>Avg HR<b>{latest.avg_hr ?? "—"} <small>bpm</small></b></span>
          </div>
        </button> : <p>No recent activity</p>}
        {selected && <dialog aria-label="Activity details" ref={el => { if (el && !el.open) el.showModal(); }} onClose={() => setSelected(null)}>
          <button aria-label="Close activity" onClick={() => setSelected(null)}>Close</button>
          <h2>{selected.name}</h2>
          <ActivityDetail id={selected.id} />
        </dialog>}
      </section>
      <section class="module totals">
        <div class="module-head"><h2><Icon name="target" />Daily totals</h2><a href="/trends?metric=steps">Trends <Icon name="arrow" size={13} /></a></div>
        <a class="steps" href="/trends?metric=steps">Steps <b>{daily?.total_steps?.toLocaleString() ?? "—"} <small>/ {daily?.daily_step_goal?.toLocaleString() ?? "—"}</small></b></a>
        <div class="track"><div style={{ width: (daily?.daily_step_goal ? Math.min(100, 100 * daily.total_steps / daily.daily_step_goal) : 0) + "%" }} /></div>
        <div class="totals-bottom">
          <a href="/trends?metric=calories">Calories<b>{daily?.total_kilocalories?.toLocaleString() ?? "—"}</b></a>
          <a href="/trends?metric=active_minutes">Intensity<b>{daily ? (daily.moderate_intensity_minutes ?? 0) + (daily.vigorous_intensity_minutes ?? 0) : "—"} <small>{daily?.intensity_minutes_goal ? "/ " + daily.intensity_minutes_goal : "min"}</small></b></a>
          <a href="/trends?metric=floors">Floors<b>{round(daily?.floors_ascended, 0)}</b></a>
        </div>
      </section>
    </div>
    <footer>
      <span class={stale ? "alarm" : ""}>{sync ? `Last sync ${formatDate(localToday(new Date(sync)))} · ${timeET(sync)} ET${stale ? " · stale" : ""}` : "Sync time unavailable"}</span>
      <span>HRV {hrv?.status?.toLowerCase() ?? "—"} · baseline {hrv?.baseline_low ?? "—"}–{hrv?.baseline_upper ?? "—"} ms</span>
      <span>Battery high {high ?? "—"} · wake {battery?.at_wake ?? daily?.body_battery_at_wake ?? "—"} · +{battery?.charged ?? daily?.body_battery_charged ?? "—"}/−{battery?.drained ?? daily?.body_battery_drained ?? "—"}</span>
      <span>Fitness age {data.fitness_age?.fitness_age ?? "—"} / {data.fitness_age?.chronological_age ?? "—"}</span>
      <a href="/docs/" target="_blank" rel="noopener">API docs <Icon name="arrow" size={13} /></a>
    </footer>
  </>;
}
