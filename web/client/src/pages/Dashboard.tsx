import { Trace } from "../components/Trace";
import { Terrain } from "../components/Terrain";
import { dated, offset } from "../lib/commands";
import { useWindow } from "../lib/useQueryState";
import { useState } from "preact/hooks";
import { useApi } from "../lib/hooks";
import { formatDate, formatDistanceKm, formatDuration, formatMinutes } from "../lib/format";

interface DailyRow {
  body_battery_most_recent: number;
  training_load: number | null;
  calendar_date: string;
  total_steps: number;
  daily_step_goal: number;
  resting_heart_rate: number;
  average_stress_level: number;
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
  sleep_hours: number;
  deep_min: number;
  light_min: number;
  rem_min: number;
  awake_min: number;
}

interface TrainingRow {
  calendar_date: string;
  score: number;
  level: string;
  feedback_short: string;
}

interface HrvRow {
  last_night_avg: number;
  calendar_date: string;
  last_night: number;
}

interface BatteryRow {
  calendar_date: string;
  charged: number;
  drained: number;
  most_recent: number;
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

export interface DashboardData {
  daily: DailyRow[];
  sleep: SleepRow[];
  training: TrainingRow[];
  hrv: HrvRow[];
  fitness_age: { chronological_age: number; fitness_age: number } | null;
  body_battery: BatteryRow[];
}

const icons = {
  Sleep: "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11ZM17 3v6m-3-3h6",
  HRV: "M2 12h4l3-8 5 16 3-8h5",
  "Resting HR": "M12 21C9 18 2 13 2 8a5.4 5.4 0 0 1 10-2 5.4 5.4 0 0 1 10 2c0 5-7 10-10 13Z",
  Stress: "M3 8q3-5 9 0t9 0M3 13q3-5 9 0t9 0M3 18q3-5 9 0t9 0",
  "Training load": "M3 20V14H7V20ZM10 20V9H14V20ZM17 20V4H21V20Z",
};

function Vital({
  name,
  value,
  unit,
  values,
  color,
  href,
}: {
  name: keyof typeof icons;
  value: string | number;
  unit?: string;
  values: (number | null | undefined)[];
  color: string;
  href: string;
}) {
  const nums = values.filter((v): v is number => v != null);
  const low = Math.min(...nums),
    high = Math.max(...nums);
  return (
    <a class="vital" style={{ "--tone": color }} href={href}>
      <svg
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        stroke-width="1.8"
        stroke-linejoin="round"
        stroke-linecap="round"
      >
        <path d={icons[name]} />
      </svg>
      <span>{name}</span>
      <strong>
        {value}
        <small>{unit}</small>
      </strong>
      <span class="blocks" aria-label="14 days">
        {values.map((v) => (
          <i
            title={v == null ? "No record" : String(v)}
            style={{
              height: v == null ? "2px" : 22 + ((v - low) / (high - low || 1)) * 78 + "%",
              opacity: v == null ? 0.24 : 0.8,
            }}
          />
        ))}
      </span>
      <em>›</em>
    </a>
  );
}

function Split({ vertical }: { vertical?: boolean }) {
  const [size, resize] = useState(vertical ? 56 : 57);
  const min = vertical ? 46 : 50,
    max = 64;
  function set(node: HTMLElement, v: number) {
    const next = Math.max(min, Math.min(max, Math.round(v)));
    node.parentElement!.style.setProperty(vertical ? "--left" : "--top", next + "%");
    resize(next);
  }
  return (
    <div
      class={vertical ? "split vertical" : "split horizontal"}
      role="separator"
      aria-label={vertical ? "Resize columns" : "Resize rows"}
      tabIndex={0}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuenow={size}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const rect = e.currentTarget.parentElement!.getBoundingClientRect();
        set(
          e.currentTarget,
          100 * (vertical ? (e.clientX - rect.left) / rect.width : (e.clientY - rect.top) / rect.height),
        );
      }}
      onKeyDown={(e) => {
        if (!e.key.startsWith("Arrow")) return;
        e.preventDefault();
        set(e.currentTarget, size + (["ArrowUp", "ArrowLeft"].includes(e.key) ? -2 : 2));
      }}
    />
  );
}

function PaneTitle({ id, title, href, action }: { id: string; title: string; href: string; action?: string }) {
  return (
    <a class="pane-title" href={href}>
      <b>{id}</b>
      {title}
      <span class="spacer" />
      <small>{action}</small>
      <span>↗</span>
    </a>
  );
}

function Runner() {
  return (
    <svg viewBox="0 0 38 32" class="runner" fill="currentColor" aria-hidden="true" shape-rendering="crispEdges">
      <path opacity=".45" d="M3 12h9v1H3zM0 17h13v1H0zM7 21h5v1H7zM9 7h5v1H9zM16 28h5v1h-5z" />
      <path d="M25 1h5v1h1v5h-1v1h-5V7h-1V2h1zM16 7h7v2h3v3h2v2h3v-2h2v-2h3v3h-2v2h-2v2h-6v-2h-2v-1h-1v2h-2v3h4v2h2v8h-1v2h-4v-2h1v-6h-7v-2h-2v-4h2v-3h2v-3h-2v1h-2v3h-3v-4h2V9h3zM13 21h2v2h2v2h-3v2H8v-2H5v-2H3v-3h4v2h3v2h2v-1h1z" />
    </svg>
  );
}

export function Dashboard() {
  const { end } = useWindow();
  const { data: dash, loading, error } = useApi<DashboardData>("/health/dashboard", { end });
  const { data: activities, error: activityError } = useApi<Activity[]>("/activities", { end, limit: "1" });
  if (!dash) return <div class="loading">{loading ? "Reading Garmin…" : error + " · Could not read Garmin"}</div>;
  const day = dash.daily.find((d) => d.calendar_date === end);
  const training = dash.training.find((d) => d.calendar_date === end);
  const battery = dash.body_battery.find((d) => d.calendar_date === end);
  const sleep = dash.sleep.find((d) => d.calendar_date === end);
  const hrv = dash.hrv.find((d) => d.calendar_date === end);
  const charge = battery?.most_recent ?? day?.body_battery_most_recent;
  const activity = activities?.[0];
  const dates = Array.from({ length: 14 }, (_, i) => offset(end, i - 13));
  const daily = dates.map((date) => dash.daily.find((d) => d.calendar_date === date));
  const route = (path: string) => dated(path, end);
  const intensity =
    day?.moderate_intensity_minutes == null && day?.vigorous_intensity_minutes == null
      ? null
      : (day?.moderate_intensity_minutes ?? 0) + (day?.vigorous_intensity_minutes ?? 0);
  return (
    <>
      <div class="tiles">
        <section
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse") return;
            const rect = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--pan", (0.5 - (e.clientX - rect.x) / rect.width) * 18 + "px");
          }}
          onPointerLeave={(e) => e.currentTarget.style.removeProperty("--pan")}
          class="pane landscape"
          tabIndex={0}
          aria-label="Readiness"
        >
          <Terrain />
          <PaneTitle id="01" title="Training readiness" href={route("/training")} />
          <a class="readout" href={route("/training")}>
            <div class="score">
              {training?.score == null ? "—" : Math.round(training.score)}
              <small>/100</small>
            </div>
            <div class="state">
              <b>{training?.level ?? "—"}</b>{" "}
              {training?.feedback_short?.replaceAll("_", " ").toLowerCase() ??
                (day ? "Awaiting score" : "No data for this day")}
            </div>
          </a>
          <a class="battery" href={route("/stress?date=" + end)}>
            <span>Body battery</span>
            <strong>
              {charge ?? "—"}
              <small> / 100</small>
            </strong>
            <div class="meter">
              <div style={{ width: (charge ?? 0) + "%" }} />
            </div>
            <span class="gain">+{battery?.charged ?? "—"}</span>
            <span class="loss">−{battery?.drained ?? "—"}</span>
          </a>
        </section>
        <section class="pane vitals" tabIndex={0} aria-label="Vitals">
          <PaneTitle id="02" title="Vitals" action="14D TREND" href={route("/trends?days=14")} />
          <Vital
            name="Sleep"
            color="var(--violet)"
            href={route("/sleep?days=7")}
            value={sleep?.sleep_hours == null ? "—" : formatMinutes(Math.round(sleep.sleep_hours * 60))}
            values={dates.map((date) => dash.sleep.find((d) => d.calendar_date === date)?.sleep_hours)}
          />
          <Vital
            name="HRV"
            color="var(--mint)"
            href={route("/trends?metric=hrv&days=14")}
            value={hrv?.last_night ?? hrv?.last_night_avg ?? "—"}
            unit="ms"
            values={dates.map((date) => {
              const row = dash.hrv.find((d) => d.calendar_date === date);
              return row?.last_night ?? row?.last_night_avg;
            })}
          />
          <Vital
            name="Resting HR"
            color="var(--coral)"
            href={route("/heart-rate?date=" + end)}
            value={day?.resting_heart_rate ?? "—"}
            unit="bpm"
            values={daily.map((d) => d?.resting_heart_rate)}
          />
          <Vital
            name="Stress"
            color="var(--gold)"
            href={route("/stress?date=" + end)}
            value={day?.average_stress_level ?? "—"}
            unit="/100"
            values={daily.map((d) => d?.average_stress_level)}
          />
          <Vital
            name="Training load"
            color="var(--teal)"
            href={route("/activities")}
            value={day?.training_load ?? "—"}
            values={daily.map((d) => d?.training_load)}
          />
        </section>
        <section class="pane monitor" tabIndex={0} aria-label="Intraday">
          <PaneTitle id="03" title="Signal monitor" action="INTRADAY · ET" href={route("/heart-rate?date=" + end)} />
          <Trace key={end} end={end} />
        </section>
        <section class="pane recent" tabIndex={0} aria-label="Last activity">
          <PaneTitle id="04" title="Last activity" action="ALL ACTIVITIES" href={route("/activities")} />
          {activity ? (
            <a class="activity" href={route("/activities?id=" + activity.id)}>
              <div class="activity-info">
                {activity.type.match(/run|walk|hik/i) ? (
                  <Runner />
                ) : (
                  <svg class="runner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d={icons.HRV} />
                  </svg>
                )}
                <div>
                  <h2>{activity.name ?? activity.type}</h2>
                  {formatDate(activity.date.slice(0, 10))} · {activity.date.slice(11, 16)} ·{" "}
                  {activity.type.replaceAll("_", " ")}
                </div>
              </div>
              <div class="results">
                <div>
                  Distance<strong>{formatDistanceKm(activity.distance_km)}</strong>
                </div>
                <div>
                  Duration
                  <strong>
                    {activity.duration_min == null ? "—" : formatDuration(Math.round(activity.duration_min * 60))}
                  </strong>
                </div>
                <div>
                  Avg HR<strong>{activity.avg_hr ?? "—"} bpm</strong>
                </div>
              </div>
            </a>
          ) : (
            <div class="loading">{activityError || (activities ? "No activities" : "Reading…")}</div>
          )}
        </section>
        <Split vertical />
        <Split />
      </div>
      <div class="ticker">
        {[
          ["Steps", day?.total_steps?.toLocaleString(), "steps", day?.daily_step_goal?.toLocaleString()],
          [
            "Calories",
            day?.total_kilocalories?.toLocaleString(),
            "calories",
            day?.active_kilocalories == null ? null : day.active_kilocalories + " active",
          ],
          [
            "Intensity",
            intensity == null ? null : intensity + "m",
            "active_minutes",
            day?.intensity_minutes_goal == null ? null : day.intensity_minutes_goal + "m",
          ],
          ["SpO₂", day?.average_spo2 == null ? null : Math.round(day.average_spo2) + "%", "spo2"],
          ["Floors", day?.floors_ascended, "floors"],
          ["Fitness age", dash.fitness_age?.fitness_age, "", dash.fitness_age?.chronological_age],
        ].map(([name, value, metric, goal]) => (
          <a href={route(metric ? "/trends?days=30&metric=" + metric : "/training")}>
            {name} <b>{value ?? "—"}</b>
            {goal != null && value != null && <small> / {goal}</small>}
          </a>
        ))}
      </div>
    </>
  );
}
