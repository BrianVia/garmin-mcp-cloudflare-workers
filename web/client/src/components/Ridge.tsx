import { curve } from "../lib/curve";
import { useState } from "preact/hooks";
import { formatDateFull } from "../lib/format";

type Reading = { day: string; value?: number | null };

export function Ridge({ week, pick }: { week: Reading[]; pick: (day: string) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const scores = week.flatMap(({ value }) => value == null ? [] : [value]);
  if (!scores.length) return <div class="pending">No readiness readings this week</div>;
  const top = Math.max(...scores);
  const span = Math.max(18, top - Math.min(...scores));
  const heights = week.map(({value}) => value == null ? 180 : 45 + (top - value) / span * 98);
  const active = hover ?? 6;
  const complete = scores.length === 7;
  const line = curve(heights);
  return (
    <div class="ridge">
      <svg viewBox="0 0 600 208" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="spectrum">
            <stop stop-color="#1bc6bc" /><stop offset=".29" stop-color="#19a3fb" />
            <stop offset=".56" stop-color="#5150ed" /><stop offset=".81" stop-color="#ae5cee" /><stop offset="1" stop-color="#ed74ac" />
          </linearGradient>
          <linearGradient id="mist" x2="0" y2="1">
            <stop offset=".41" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
          </linearGradient>
          <mask id="fade" x="-20%" width="140%"><rect x="-70" width="740" height="208" fill="url(#mist)" /></mask>
        </defs>
        {complete && <>
          <g mask="url(#fade)">
            {Array.from({length: 28}, (_, i) => {
              const t = i / 28;
              const fold = heights.map((y, j) =>
                y * (1 - t) + t * 185 + Math.sin(t * 6 + j * 1.5) * 44 * Math.sin(Math.PI * t));
              const edge = `M-78 208 C-42 208 -36 ${fold[0]} 0 ${fold[0]}`;
              const tail = `C643 ${fold[6]} 647 208 678 208Z`;
              const path = curve(fold);
              return <path key={i} d={edge + path.slice(path.indexOf("C")) + tail}
                fill="url(#spectrum)" fill-opacity={i % 7 === 0 ? .16 : .022}
                stroke="white" stroke-opacity={i % 7 === 0 ? .75 : .35} stroke-width=".9" />;
            })}
          </g>
          <path d={line} stroke="url(#spectrum)" stroke-width="3" fill="none" />
        </>}
      </svg>
      {week.map(({ day, value }, i) =>
        <button key={day} class="sample" style={{ left: i / 6 * 100 + "%", "--y": heights[i]! / 208 * 100 + "%" }}
          aria-label={`${formatDateFull(day)}, readiness ${value ?? "unavailable"}`}
          aria-pressed={active === i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}
          onFocus={() => setHover(i)} onBlur={() => setHover(null)} onClick={() => { setHover(null); pick(day); }}>
          {value != null && <><i /><b>{value}</b></>}
          <span>{formatDateFull(day).split(",")[0]}</span>
        </button>
      )}
    </div>
  );
}
