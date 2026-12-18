import { useMemo, useState } from "preact/hooks";
import { useApi } from "../lib/hooks";

type Sample = { timestamp_gmt: number; value: number };
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit" });

export function Trace({ end }: { end: string }) {
  const [signal, choose] = useState("heart_rate");
  const { data, loading } = useApi<Record<string, Sample[]>>(
    "/health/" + (signal === "heart_rate" ? "heart-rate/" : "stress/") + end,
  );
  const [cursor, scrub] = useState<number>();
  const { samples, max, min, first, duration, x, y, path } = useMemo(() => {
    const samples = data?.[signal]?.filter((s) => s.value != null && s.value >= 0) ?? [];
    const values = samples.map((s) => s.value);
    const min = Math.floor(Math.min(...values) / 10) * 10;
    const max = Math.max(min + 10, Math.ceil(Math.max(...values) / 10) * 10);
    const span = max - min || 1;
    const first = samples[0]?.timestamp_gmt ?? 0;
    const duration = (samples.at(-1)?.timestamp_gmt ?? 0) - first || 1;
    const x = (s: Sample) => ((s.timestamp_gmt - first) / duration) * 1000;
    const y = (s: Sample) => ((max - s.value) / span) * 144 + 4;
    const path = samples.map((s) => x(s) + "," + y(s)).join(" ");
    return { samples, max, min, first, duration, x, y, path };
  }, [data, signal]);
  const selected = cursor == null ? samples.at(-1) : samples[cursor];
  const color = signal === "heart_rate" ? "var(--coral)" : signal === "stress" ? "var(--gold)" : "var(--mint)";
  return (
    <div class="trace" style={{ "--signal": color }}>
      <div class="tracebar">
        {Object.entries({ heart_rate: "Heart rate", stress: "Stress", body_battery: "Battery" }).map(
          ([key, label]) => (
            <button
              aria-pressed={signal === key}
              onClick={() => {
                scrub(undefined);
                choose(key);
              }}
            >
              {label}
            </button>
          ),
        )}
        <span class="spacer" />
        {selected && (
          <output>
            {clock.format(selected.timestamp_gmt)} <b>{selected.value}</b>
            {signal === "heart_rate" && " bpm"}
          </output>
        )}
      </div>
      {samples.length && selected ? (
        <div class="scope">
          {[max, (max + min) / 2, min].map((tick, i) => (
            <span class="tick" style={{ top: i * 50 + "%" }}>
              {tick}
            </span>
          ))}
          <svg key={signal} viewBox="0 0 1000 152" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="tail" x1="0" y1="0" x2="0" y2="1">
                <stop stop-color={color} stop-opacity=".46" />
                <stop offset="1" stop-color={color} stop-opacity=".025" />
              </linearGradient>
              <pattern id="bars" width="5" height="5" patternUnits="userSpaceOnUse">
                <rect width="3" height="5" fill="white" />
              </pattern>
              <mask id="screen">
                <rect width="100%" height="100%" fill="url(#bars)" />
              </mask>
            </defs>
            <polygon points={`0,152 ${path} 1000,152`} fill="url(#tail)" mask="url(#screen)" />
            <polyline
              points={path}
              fill="none"
              stroke={color}
              stroke-width="1.7"
              stroke-linejoin="round"
              vector-effect="non-scaling-stroke"
            />
          </svg>
          <div class="crosshair" style={{ left: x(selected) / 10 + "%" }}>
            <i style={{ top: y(selected) / 1.52 + "%" }} />
          </div>
          <input
            type="range"
            min="0"
            max={samples.length - 1}
            value={cursor ?? samples.length - 1}
            aria-label="Inspect reading"
            aria-valuetext={clock.format(selected.timestamp_gmt) + " " + selected.value}
            onInput={(e) => scrub(+e.currentTarget.value)}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const target = first + ((e.clientX - rect.left) / rect.width) * duration;
              const next = samples.findIndex((s) => s.timestamp_gmt >= target);
              scrub(next < 0 ? samples.length - 1 : next);
            }}
            onPointerLeave={e => { if (e.pointerType === "mouse") scrub(undefined); }}
          />
          <div class="axis">
            {Array.from({ length: 7 }, (_, i) => {
              const ts = first + (duration * i) / 6;
              const rounded = duration > 12 * 3600000 ? Math.round(ts / 3600000) * 3600000 : ts;
              return <span>{clock.format(i === 0 || i === 6 ? ts : rounded)}</span>;
            })}
          </div>
        </div>
      ) : (
        <div class="loading">{loading ? "Reading…" : "No recordings for this day"}</div>
      )}
    </div>
  );
}
