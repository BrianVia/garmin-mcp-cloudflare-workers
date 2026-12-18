import { useId, useState } from "preact/hooks";
import { formatDate, formatMinutes, utc } from "../lib/format";
import type { Reading, Signal } from "../lib/brief";
import { useApi } from "../lib/hooks";
import type { SleepDetail } from "../pages/Sleep";

export function Trace({ days, signal, unit = "", mini = false }: {
  days: Reading[]; signal: Signal; unit?: string; mini?: boolean;
}) {
  const id = useId();
  const [cursor, setCursor] = useState<number | null>(null);
  const values = days.map(d => d[signal]);
  const valid = values.filter((v): v is number => v != null);
  if (!valid.length) return mini ? null : <p>No readings in this window.</p>;
  const low = Math.min(...valid), high = Math.max(...valid);
  const points = values.map((v, i) => v == null ? null : {
    x: i / (days.length - 1) * 100,
    y: high === low ? 50 : 88 - (v - low) / (high - low) * 76,
  });
  const path = points.map((p, i) => {
    if (!p) return "";
    const prev = points[i - 1];
    if (!prev) return `M${p.x},${p.y}`;
    const mid = (prev.x + p.x) / 2;
    return `C${mid},${prev.y} ${mid},${p.y} ${p.x},${p.y}`;
  }).join(" ");
  const i = cursor ?? days.length - 1;
  const value = values[i];
  const label = `${formatDate(days[i]!.day)} · ${value == null ? "No reading" : value.toLocaleString() + unit}`;
  return <div class={mini ? "micro" : "plot"}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="currentColor" stop-opacity=".28" />
        <stop offset="1" stop-color="currentColor" stop-opacity="0" />
      </linearGradient></defs>
      {valid.length === days.length && <path d={path + "V100H0Z"} fill={`url(#${id})`} />}
      <path d={path} fill="none" stroke="currentColor" stroke-width={mini ? 1.4 : 2.4} vector-effect="non-scaling-stroke" />
    </svg>
    {points.map((p, j) => p && (!mini || j === i) &&
      <i key={j} class={i === j ? "lit" : ""} style={{ left: p.x + "%", top: p.y + "%" }} />)}
    {!mini && <>
      <output>{label}</output>
      <input type="range" aria-label="Inspect daily readings" aria-valuetext={label}
        min={0} max={days.length - 1} value={i}
        onInput={e => setCursor(e.currentTarget.valueAsNumber)}
        onPointerMove={e => {
          const rect = e.currentTarget.getBoundingClientRect();
          setCursor(Math.round(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * (days.length - 1)));
        }}
        onPointerLeave={() => setCursor(null)} onBlur={() => setCursor(null)} />
      <div class="axis">{[0, 4, 9, 13].map(n => <span key={n}>{formatDate(days[n]!.day)}</span>)}</div>
    </>}
  </div>;
}

const stageNames = ["Deep", "Light", "REM", "Awake"];
const stageColors = ["#7775ff", "#88bfff", "#d2b4ff", "#ffba7f"];

export function Stages({ day }: { day: Reading }) {
  const { data, loading } = useApi<SleepDetail>("/health/sleep/" + day.day);
  const levels = data?.levels ?? [];
  if (!levels.length) return <p>{loading ? "Reading sleep stages…" : "No stage timeline for this night."}</p>;
  const start = utc(levels[0]!.start_gmt), end = utc(levels.at(-1)!.end_gmt);
  const time = (ts: number) => new Date(ts).toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", timeZone: "America/New_York",
  });
  const minutes = [day.sleep?.deep_min, day.sleep?.light_min, day.sleep?.rem_min, day.sleep?.awake_min];
  return <div class="stages">
    <div class="legend">{stageNames.map((name,i) =>
      <span style={{ color: stageColors[i] }}>{name} <b>{formatMinutes(minutes[i])}</b></span>)}</div>
    <div class="plot">
      {levels.map((l,i) => {
        const from = utc(l.start_gmt), to = utc(l.end_gmt);
        const level = l.activity_level;
        if (!(end > start) || !stageColors[level]) return null;
        return <span key={i} title={`${stageNames[level]} · ${time(from)} – ${time(to)}`} style={{
          left: (from - start) / (end - start) * 100 + "%", width: (to - from) / (end - start) * 100 + "%",
          bottom: (level * 25 + 3) + "%", background: stageColors[level],
        }} />;
      })}
      <div class="axis"><span>{time(start)}</span><span>Recorded stages · ET</span><span>{time(end)}</span></div>
    </div>
  </div>;
}
