import { useEffect, useRef } from "preact/hooks";
import { ActivityDetail } from "../components/ActivityDetail";
import { Sparkline } from "../components/Sparkline";
import { formatDate, formatDateFull, formatDistanceMeters, formatMinutes } from "../lib/format";
import { keys, metrics, series, value, words, type Activity, type Day, type Metric, type WallData } from "./data";
import { Icon } from "./Icon";
import { Terrain } from "./Terrain";

function context(d: Day, metric: Metric) {
  switch (metric) {
    case "readiness": return [words(d.level), words(d.feedback)].filter(Boolean).join(" · ");
    case "battery": return `Wake ${value(d.wake)} · +${value(d.charged)} / −${value(d.drained)}`;
    case "sleep": return `Deep ${value(d.deep, "sleep")} · REM ${value(d.rem, "sleep")}`;
    case "hrv": return `${words(d.status) ?? "Overnight"} · Baseline ${value(d.baseline_low)}–${value(d.baseline_upper)} ms`;
    case "resting": return "Daily resting heart rate";
    case "stress": return "Average daily stress";
    case "load": return "Sum of recorded training loads over 7 days";
  }
}

interface PanelProps {
  rows: Day[];
  metric: Metric;
  pick: (k: Metric) => void;
  choose: (date: string) => void;
}
export function DayPanel({ rows, metric, pick, choose, detail, last, show }: PanelProps & {
  detail: boolean; last?: Activity; show: (panel: "activity" | "all") => void;
}) {
  const d = rows.at(-1)!;
  const [label, unit, color, href] = metrics[metric];
  const link = ["/sleep", "/stress", "/heart-rate"].includes(href) ? href + "?date=" + d.day : href;
  return <div class={'daily' + (detail ? ' detail' : '')} style={{ "--tone": color }}>
    <section class="hero">
      <div class="score">
        <button class="caption" data-key={metric} onClick={() => pick(metric)}>
          <Icon name={metric} size={21} />{metric === "load" ? "Training load" : label}
        </button>
        <div class="figure" data-metric={metric}>{value(d[metric], metric)}<small>{unit || (["readiness", "battery", "stress"].includes(metric) ? "/ 100" : "")}</small></div>
        <div class="verdict">{d[metric] == null ? "No reading" : context(d, metric)}</div>
        {detail && <a href={link}>Open {link.split(/[/?]/)[1]?.replace("-", " ")} <Icon name="arrow" size={15}/></a>}
      </div>
      <div class="landscape">
        <div class="plotLabel"><i />{rows.length}-day {metric === "readiness" ? "readiness" : "history"}</div>
        <Terrain rows={rows} metric={metric} select={choose}/>
      </div>
    </section>
    <section class="signals" aria-label="Daily metrics">
      {(detail ? keys : keys.slice(1)).map(k => {
        const [title, suffix, tone] = metrics[k];
        const samples = rows.slice(-14).map(row => row[k]).filter((n): n is number => n != null && n >= 0);
        return <button key={k} data-key={k} title={k === "load" ? "Training load over seven days" : title} onClick={() => pick(k)} aria-pressed={detail && k === metric}
          style={{ "--tone": tone }}>
          <span class="signalName"><Icon name={k} size={17}/>{k === "readiness" ? "Readiness" : title}</span>
          <span class="number">{value(d[k], k)}<small>{suffix}</small></span>
          <Sparkline data={samples} height={27} color={tone}/>
        </button>;
      })}
    </section>
    <div class="activity">
      <button disabled={!last} onClick={() => show("activity")}>
        <span class="walk"><Icon name={last?.type === 'walking' ? 'walk' : 'readiness'} size={22}/></span>
        <span class="workout"><small>Last activity {last && ' · ' + formatDate(last.date.slice(0, 10))}</small>
          <strong>{last?.name || last?.type || "No activity recorded"}</strong>
        </span>
        {last && <span class="summary">{formatDistanceMeters(last.distance)}<i/>{last.duration == null ? "—" : formatMinutes(last.duration / 60)}<i/>{value(last.hr)} bpm</span>}
        <Icon name="right" size={15}/>
      </button>
      <button class="more" onClick={() => show("all")}><Icon name="grid" size={16}/>All signals</button>
    </div>
  </div>;
}

export function MonthPanel({ rows, metric, pick, choose }: PanelProps) {
  const [label, unit, tone] = metrics[metric];
  const numbers = rows.flatMap(r => r[metric] == null ? [] : [r[metric]]);
  const max = Math.max(1, ...numbers);
  return <section class="month" style={{ "--tone": tone }}>
    <header><div><span class="caption">30-day average</span>
      <h2>{numbers.length ? value(numbers.reduce((a, b) => a + b, 0) / numbers.length, metric) : "—"} {unit}</h2></div>
      <select aria-label="Month metric" value={metric} onChange={e => pick(e.currentTarget.value as Metric)}>
        {keys.map(k => <option value={k}>{metrics[k][0]}</option>)}
      </select>
    </header>
    <div class="calendar" aria-label={label}>
      {rows.map(d => <button onClick={() => choose(d.day)} title={formatDateFull(d.day)} key={d.day}>
        <span>{formatDate(d.day)}</span>
        <strong>{value(d[metric], metric)}</strong>
        <i style={{ width: (d[metric] ?? 0) / max * 100 + "%" }}/>
      </button>)}
    </div>
  </section>;
}

export function Peek({ data, end, summary, go }: { data: WallData; end: string; summary: boolean; go: () => void }) {
  const rows = series(data, end, summary ? 30 : 14);
  const d = rows.at(-1)!;
  const scores = rows.flatMap(row => row.readiness == null ? [] : [row.readiness]);
  const mean = (k: Metric) => {
    const nums = rows.flatMap(row => row[k] == null ? [] : [row[k]]);
    return nums.length ? nums.reduce((a, b) => a + b) / nums.length : null;
  };
  const read = (k: Metric) => value(summary ? mean(k) : d[k], k);
  return <button class="peek" onClick={go} aria-label={summary ? "30 days ending " + formatDateFull(end) : formatDateFull(end)}>
    <div class="peekBody">
      <strong>{summary ? "30 days" : formatDateFull(end)}</strong>
      <small>{summary ? "Avg. readiness" : "Readiness"}</small>
      <b>{read("readiness")}</b>
      <Sparkline color="#5dccff" height={42} data={scores}/>
      {(["sleep","hrv","resting"] as const).map(k => <span style={{"--tone":metrics[k][2]}}>
        <Icon name={k}/>{read(k)} {metrics[k][1]}
      </span>)}
    </div>
  </button>;
}

export function Details({ day, age, activity, close }: {
  day: Day; age: WallData["age"]; activity?: Activity; close: () => void;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => { el.current?.showModal(); }, []);
  const mins = (n: number | null | undefined) => n == null ? "—" : formatMinutes(n / 60);
  const entries = [
    ["Steps / goal", value(day.steps) + " / " + value(day.daily_step_goal)],
    ["Intensity / goal (min)", value(day.intensity) + " / " + value(day.intensity_minutes_goal)],
    ["Calories / active", value(day.calories) + " / " + value(day.active_kilocalories)],
    ["Fitness age / actual (latest)", value(age?.fitness_age) + " / " + value(age?.chronological_age)],
    ["SpO₂ (%)", value(day.spo2)], ["Floors", value(day.floors)], ["Recovery", day.recovery_time == null ? "—" : value(day.recovery_time) + "h"],
    ["Stress · low / medium / high", [day.low_stress_seconds,day.medium_stress_seconds,day.high_stress_seconds].map(mins).join(" / ")],
  ];
  return <dialog ref={el} onClose={close} aria-label={activity ? "Activity" : "All signals"}>
    <header><h2>{activity ? activity.name : formatDateFull(day.day)}</h2>
      <button aria-label="Close" onClick={() => el.current?.close()}><Icon name="close"/></button>
    </header>
    {activity ? <ActivityDetail id={activity.id}/> : <>
      {entries.map(([label, text]) => <div class="stat"><span>{label}</span><b>{text}</b></div>)}
      <a href="/trends">Explore trends <Icon name="arrow"/></a>
    </>}
  </dialog>;
}
