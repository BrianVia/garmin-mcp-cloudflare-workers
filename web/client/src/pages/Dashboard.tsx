import { useEffect, useRef, useState } from "preact/hooks";
import { useApi } from "../lib/hooks";
import { useQueryState } from "../lib/useQueryState";
import { formatDate, formatDistanceKm, formatMinutes } from "../lib/format";
import { ActivityDetail } from "../components/ActivityDetail";
import { Sparkline } from "../components/Sparkline";
import { Icon } from "../components/Icon";
import { Bloom, Mini } from "../components/Bloom";
import type { Day } from "../lib/bloom";
import type { ComponentChildren } from "preact";

const metrics = {
  battery: ["Body battery", "", "#8bdfd2", "/stress", "Your last recorded charge. A higher charge makes the portrait brighter."],
  sleep: ["Sleep", "", "#b9a2ff", "/sleep", "Sleep duration on the wake date. Deep sleep, REM and Garmin’s sleep feedback shape the color and calm of the bloom."],
  hrv: ["Overnight HRV", "ms", "#98c4ff", "/trends?metric=hrv", "Higher overnight heart rate variability adds folds and more fluid movement."],
  resting: ["Resting HR", "bpm", "#ff94ad", "/heart-rate", "The center pulses at your resting heart rate for this day."],
  stress: ["Stress", "", "#ffbf8d", "/stress", "Higher average stress creates more turbulence around the edges."],
  load: ["Training load", "", "#e7aaf6", "/activities", "Total activity load recorded over the seven days ending on this date."],
  readiness: ["Training readiness", "/ 100", "#e9cdff", "/training", "Garmin’s training readiness score and recovery feedback for the selected day."],
} as const;
type Metric = keyof typeof metrics;
const readings = Object.keys(metrics).slice(0, 6) as Exclude<Metric, "readiness">[];
type Activity = { id: number; name: string; type: string; date: string; duration_min: number; distance_km: number };
type Age = { fitness_age: { fitness_age: number; chronological_age: number } | null };

export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
export function shift(date: string, count: number) {
  return new Date(Date.parse(date) + count * 86400000).toISOString().slice(0, 10);
}
export const validDay = (date: string) => /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && shift(date, 0) === date && date <= today();
const words = (s?: string | null) => s?.replaceAll("_", " ").toLowerCase().replace(/^./, c => c.toUpperCase());
export const duration = (seconds: number | null) => seconds == null ? "—" : formatMinutes(Math.round(seconds / 60));
const value = (key: Metric, n: number | null) => key === "sleep" ? duration(n) : n == null ? "—" : Math.round(n);

export function DateControl({ date, change }: { date: string; change: (day: string) => void }) {
  const now = today();
  return <div class="when">
    <button aria-label="Previous day" onClick={() => change(shift(date, -1))}><Icon name="prev" size={16} /></button>
    <label><Icon name="calendar" size={16} />
      {date === now ? "Today, " + formatDate(date) : new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
      <input type="date" aria-label="Portrait date" value={date} max={now} onClick={e => { if (e.isTrusted) e.currentTarget.showPicker?.(); }} onChange={e => { if (validDay(e.currentTarget.value)) change(e.currentTarget.value); }} />
    </label>
    <button disabled={date === now} aria-label="Next day" onClick={() => change(shift(date, 1))}><Icon name="next" size={16} /></button>
    {date !== now && <button onClick={() => change(now)}>Today</button>}
  </div>;
}

function Sheet({ close, children, title }: { close: () => void; children: ComponentChildren; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={dialog} aria-label={title} onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <section>
      <button class="close" aria-label="Close" onClick={close}><Icon name="close" /></button>
      <h2>{title}</h2>
      {children}
    </section>
  </dialog>;
}

function MetricDetail({ days, metric }: { days: Day[]; metric: Metric }) {
  const day = days.at(-1)!;
  const [focus, setFocus] = useState<number>();
  const [, unit, color, href, explanation] = metrics[metric];
  const row = days[focus ?? -1] ?? day;
  const numbers = days.map(d => d[metric]).filter(n => n != null);
  const max = Math.max(...numbers);
  const low = Math.min(...numbers);
  const stats = {
    battery: [["Wake", day.wake], ["Charged", day.charged], ["Drained", day.drained]],
    sleep: [["Deep", duration(day.deep)], ["REM", duration(day.rem)]],
    hrv: [["Status", words(day.status)], ["Baseline", day.baseline_low != null && day.baseline_upper != null ? day.baseline_low + "–" + day.baseline_upper + " ms" : "—"]],
    readiness: [["Level", words(day.level)], ["Feedback", words(day.feedback_short)], ["Recovery", day.recovery_time != null ? day.recovery_time + " h" : "—"]],
  };
  return <div class="metric-detail" style={{ "--signal": color }}>
    <p>{explanation}</p>
    <div class="focus-value" aria-live="polite">{value(metric, row[metric])} <small>{unit} · {formatDate(row.date)}</small></div>
    <div class="bars" onPointerLeave={() => setFocus(undefined)}>
      {days.map((d, i) => {
        const n = d[metric];
        return <button key={d.date} aria-label={formatDate(d.date) + " " + value(metric, n) + " " + unit}
          onFocus={() => setFocus(i)} onBlur={() => setFocus(undefined)} onPointerEnter={() => setFocus(i)} onClick={() => setFocus(i)}
          aria-pressed={row === d}>
          <i style={{ height: n == null ? "0%" : 12 + 85 * (n - low) / (max - low || 1) + "%" }} />
        </button>;
      })}
    </div>
    <div class="axis"><span>{formatDate(days[0]!.date)}</span><span>{numbers.length ? value(metric, low) + " – " + value(metric, max) : "No readings"}</span><span>{formatDate(day.date)}</span></div>
    {metric in stats && <dl>{stats[metric as keyof typeof stats].map(([label, n]) => <div><dt>{label}</dt><dd>{n ?? "—"}</dd></div>)}</dl>}
    <a class="action" href={href + (href.includes("?") ? "&" : "?") + "date=" + day.date}>Explore {metric === "load" ? "activities" : metrics[metric][0].toLowerCase()} <Icon name="arrow" /></a>
  </div>;
}

function Gallery({ days, date, change }: { days: Day[]; date: string; change: (date: string) => void }) {
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = current.current;
    if (!button) return;
    const rail = button.parentElement!;
    rail.scrollLeft += button.getBoundingClientRect().left - rail.getBoundingClientRect().left
      - (rail.clientWidth - button.offsetWidth) / 2;
  }, [date]);
  return <div class="gallery" aria-label="Daily portraits" onPointerMove={e => {
    if (e.buttons !== 1 || e.pointerType === "touch") return;
    const day = (e.target as Element).closest("button")?.dataset.day;
    if (day && day !== date) change(day);
  }}>
    {days.map(d => <button key={d.date} data-day={d.date} aria-label={formatDate(d.date)}
      ref={d.date === date ? current : undefined} aria-pressed={d.date === date} onPointerDown={e => { if (e.pointerType === "mouse") change(d.date); }} onClick={() => change(d.date)}>
      <Mini day={d} />
      <span>{new Date(d.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" })} {d.date.slice(-2)}</span>
    </button>)}
  </div>;
}

export function Dashboard() {
  const [query, setQuery] = useQueryState("date");
  const date = validDay(query) ? query : today();
  const [end, setEnd] = useState(() => date >= shift(today(), -13) ? today() : date);
  const [detail, setDetail] = useState<Metric | "guide" | "activity" | null>(null);
  const { data, loading, error } = useApi<Day[]>("/health/portraits", { end });
  const { data: activities } = useApi<Activity[]>("/activities", { end, limit: "100" });
  const { data: age } = useApi<Age>("/health/dashboard");
  const start = shift(end, -13);
  const change = (next: string) => setQuery(next === today() ? "" : next);
  useEffect(() => {
    if (date < start || date > end) setEnd(date);
  }, [date]);
  useEffect(() => {
    function arrow(e: KeyboardEvent) {
      if (detail || e.altKey || e.metaKey || e.ctrlKey || e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowLeft") change(shift(date, -1));
      if (e.key === "ArrowRight" && date < today()) change(shift(date, 1));
    }
    window.addEventListener("keydown", arrow);
    return () => window.removeEventListener("keydown", arrow);
  }, [date, detail]);

  const since = shift(date, -13);
  const days = data?.filter(d => d.date <= date && d.date >= since) ?? [];
  const day = days.at(-1);
  const activity = activities?.find(a => a.date.slice(0, 10) <= date);
  const control = <DateControl date={date} change={change} />;
  if (error || !day || day.date !== date) return <main class="empty">
    {control}<h1>{loading ? "Gathering signals…" : error ? "Garmin unavailable" : "No readings for this day"}</h1>
    {day && <button onClick={() => change(day.date)}>View {formatDate(day.date)}</button>}
    {error && <button onClick={() => location.reload()}>Retry</button>}
  </main>;

  const fa = age?.fitness_age;
  const title = words(day.feedback_short) ?? words(day.level) ?? "Awaiting data";
  const extras = [
    ["Steps", day.steps?.toLocaleString(), "steps", day.daily_step_goal && "Goal " + day.daily_step_goal.toLocaleString()],
    ["Intensity", day.intensity, "active_minutes", day.intensity_minutes_goal && "Goal " + day.intensity_minutes_goal + " min"],
    ["Calories", day.calories?.toLocaleString(), "calories", day.active_kilocalories != null && day.active_kilocalories + " active"],
    ["SpO₂", day.average_spo2 != null ? Math.round(day.average_spo2) + "%" : null, "spo2"],
    ["Floors", day.floors_ascended != null ? Math.round(day.floors_ascended) : null, "floors"],
    ["Fitness age", fa?.fitness_age, null, fa && "Latest · actual " + fa.chronological_age],
  ];
  return <main>
    <section class="portrait">
      <div class="summary">
        {control}
        <button class="readiness" onClick={() => setDetail("readiness")}>
          <span class="kicker">Training readiness <Icon name="arrow" size={14} /></span>
          <span class="score">{value("readiness", day.readiness)}<small>/ 100</small></span>
          <span class="verdict">{title}</span>
        </button>
        {activity && <button class="latest" onClick={() => setDetail("activity")}>
          <span class="kicker">Last activity <Icon name="arrow" size={14} /></span>
          <span class="activity-name"><Icon name="run" size={21} />{activity.name || words(activity.type)}</span>
          <span>{activity.date.slice(0, 10) === today() ? "Today" : formatDate(activity.date.slice(0, 10))} · {formatMinutes(Math.round(activity.duration_min))}{activity.distance_km > 0 && " · " + formatDistanceKm(activity.distance_km)}</span>
        </button>}
      </div>
      <Bloom day={day} onInspect={i => setDetail(readings[i]!)} explain={() => setDetail("guide")} />
      <div class="readings">
        {readings.map(key => {
          const [label, unit, color] = metrics[key];
          return <button key={key} class="reading" style={{ "--signal": color }} onClick={() => setDetail(key)}>
            <Icon name={key} size={20} />
            <span>{label}<strong>{value(key, day[key])}<small>{unit || (key === "load" ? "7d" : "")}</small></strong></span>
            <Sparkline color={color} height={32} data={days.map(d => d[key]).filter(n => n != null)} />
            <Icon name="next" size={13} />
          </button>;
        })}
      </div>
    </section>
    <section class="timeline">
      <div class="row-between"><h2 class="kicker">Daily portraits</h2><span>Drag to explore <kbd>←</kbd> <kbd>→</kbd></span></div>
      <Gallery days={data!.filter(d => d.date >= start)} date={date} change={change} />
    </section>
    <section class="extras">
      <div class="row-between"><h2 class="kicker">More signals · {formatDate(date)}</h2><a href={"/oura?date=" + date}>Compare with Oura <Icon name="arrow" size={14} /></a></div>
      <div>{extras.map(([label, n, path, sub]) => <a href={path ? "/trends?metric=" + path : "/training"}>{label}<strong>{n ?? "—"}</strong>{sub || ""}</a>)}</div>
    </section>
    {detail && <Sheet close={() => setDetail(null)} title={detail === "guide" ? "Reading your bloom" : detail === "activity" ? activity?.name || "Last activity" : metrics[detail][0]}>
      {detail === "guide" ? <div class="guide">
        <p>Each day grows a different shape. Select a strand or a reading to see its history.</p>
        {readings.slice(0, 5).map(k => <button onClick={() => setDetail(k)} style={{ "--signal": metrics[k][2] }}><Icon name={k} />{metrics[k][4]}</button>)}
        <p>Missing signals use neutral settings. Without resting HR, the pulse stops.</p>
      </div> : detail === "activity" ? activity && <ActivityDetail id={activity.id} /> : <MetricDetail days={days} metric={detail} />}
    </Sheet>}
  </main>;
}
