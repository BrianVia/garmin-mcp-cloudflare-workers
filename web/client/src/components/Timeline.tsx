import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  dateKey,
  day,
  eastern,
  hour,
  label,
  keys,
  lanes,
  measure,
  clock,
  reading,
  nights,
  stages,
  type Activity,
  type Day,
  type Lane,
  type Series,
} from "../lib/river";
import { detailed, drawChart, stageColors } from "../lib/plot";
import { Icon } from "./Icon";
import { api } from "../lib/api";

const scales = [
  ["1H", hour],
  ["1D", day],
  ["7D", 7 * day],
  ["1M", 30 * day],
  ["1Y", 365 * day],
  ["5Y", 1825 * day],
] as const;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
type Window = { end: number; span: number };

function ticksFor(start: number, span: number, width: number) {
  const min = (span * (width < 500 ? 62 : 95)) / width;
  const step =
    [1 / 60, 2 / 60, 5 / 60, 0.25, 0.5, 1, 2, 3, 6, 12, 24, 48, 72, 168, 336, 720, 2160, 4320, 8760]
      .map((h) => h * hour)
      .find((v) => v >= min && (span < day * 2 || v >= day)) ?? 8760 * hour;
  const ticks = [];
  const midnight = eastern(dateKey(start));
  for (let t = midnight + Math.ceil((start - midnight) / step) * step; t <= start + span; t += step) {
    ticks.push(step >= day ? eastern(dateKey(t + 6 * hour)) : t);
  }
  return ticks;
}

type Props = {
  now: number;
  end: number;
  setEnd: (time: number) => void;
  daily: Series;
  dates: Map<string, Day>;
  activities: Activity[];
  inspect: (id: Lane | Activity) => void;
};

export function Timeline({ now, end, setEnd, daily, dates, activities, inspect }: Props) {
  const [span, setSpan] = useState(day * 7);
  const [order, setOrder] = useState(keys);
  const [pinned, setPinned] = useState<Lane[]>([]);
  const [folded, setFolded] = useState<Lane[]>([]);
  const [edit, setEdit] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(74);
  const [samples, setSamples] = useState<Partial<Series>>();
  const [error, setError] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  const target = useRef<Window>({ end, span });
  const frame = useRef(0);
  const start = end - span;
  const date = dateKey(end);
  const row = dates.get(date);
  const minTime = now - 1825 * day;
  const tight = width < 500;
  const top = tight ? 74 : 84;
  const layout = [...pinned, ...order.filter((k) => !pinned.includes(k))];
  const rows = layout.map((k) => [k, folded.includes(k) && !edit ? 36 : height] as [Lane, number]);
  const ticks = useMemo(() => ticksFor(start, span, width), [start, span, width]);
  const sleep = useMemo(() => nights(samples?.sleep ?? []), [samples]);
  const events = useMemo(() => activities.map((a) => ({ ...a, ms: eastern(a.date) })), [activities]);

  useLayoutEffect(() => {
    const resize = new ResizeObserver(() => {
      setWidth(canvas.current!.clientWidth);
      setHeight(lane.current!.offsetHeight);
    });
    resize.observe(lane.current!);
    resize.observe(plot.current!);
    return () => resize.disconnect();
  }, []);
  useEffect(() => {
    let current = true;
    setError(false);
    if (span > 8 * day) {
      setSamples(undefined);
      return;
    }
    const timer = setTimeout(() => {
      api<Partial<Series>>("/health/river/" + date)
        .then((data) => {
          if (current) setSamples(data);
        })
        .catch(() => {
          if (current) {
            setSamples(undefined);
            setError(true);
          }
        });
    }, 90);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [date, span > 8 * day]);

  useLayoutEffect(() => {
    drawChart(canvas.current!, start, end, rows, daily, samples, top, ticks);
  }, [span, end, width, height, order, folded, pinned, daily, samples, edit]);

  function move(to: number, scale: number, instant = false) {
    const dest = { end: clamp(to, minTime, now), span: clamp(scale, hour / 6, 1825 * day) };
    target.current = dest;
    cancelAnimationFrame(frame.current);
    setCursor(null);
    const begin = performance.now();
    function animate(time: number) {
      const t = 1 - (1 - clamp((time - begin) / 340, 0, 1)) ** 4;
      const z = span * (dest.span / span) ** t;
      const progress = span === dest.span ? t : (z - span) / (dest.span - span);
      setSpan(t === 1 ? dest.span : z);
      setEnd(t === 1 ? dest.end : end + (dest.end - end) * progress);
      if (t < 1) frame.current = requestAnimationFrame(animate);
    }
    if (instant || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) animate(begin + 340);
    else frame.current = requestAnimationFrame(animate);
  }
  function zoom(factor: number, anchor = 1) {
    const to = target.current;
    const next = clamp(to.span * factor, hour / 6, 1825 * day);
    move(to.end + (1 - anchor) * (next - to.span), next);
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useLayoutEffect(() => {
    const el = plot.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY))
        move(target.current.end + (span * e.deltaX) / width, target.current.span);
      else
        zoom(
          Math.exp(clamp(e.deltaY * (e.ctrlKey ? 0.012 : 0.0035), -0.9, 0.9)),
          (e.clientX - el.getBoundingClientRect().left) / width,
        );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const pointers = useRef(new Map<number, number>());
  const drag = useRef({ x: 0, end, span, distance: 0 });
  function focusNight(night: { start: number; end: number }) {
    move(night.end + hour / 2, night.end - night.start + hour);
  }
  const at = cursor == null ? null : start + cursor * span;
  const hovered = at == null ? null : dates.get(dateKey(at));
  const step = (dir: number) => {
    const nextDate = dateKey(Date.parse(date) + (dir + 0.5) * day);
    move(span >= day ? eastern(nextDate) + (end - eastern(date)) : end + dir * span, span);
  };
  const select = (d: string) => {
    if (d) move(eastern(dateKey(Date.parse(d) + 36 * hour)) - 1, span);
  };
  const eventsInView = events.filter((a) => a.ms >= start && a.ms <= end);
  const entryWidth = tight || span > 10 * day ? 26 : 80;
  const position = (ms: number) => clamp(((ms - start) / span) * width, entryWidth / 2, width - entryWidth / 2);
  const markers: (Activity & { ms: number })[] = [];
  for (const a of eventsInView) {
    const previous = markers.at(-1);
    if (!previous || position(previous.ms) - position(a.ms) >= entryWidth) markers.push(a);
  }

  function reorder(key: Lane, dir: number) {
    const group = pinned.includes(key) ? pinned : order.filter((k) => !pinned.includes(k));
    const adjusted = group.slice();
    const i = group.indexOf(key);
    adjusted.splice(i, 1);
    adjusted.splice(clamp(i + dir, 0, adjusted.length), 0, key);
    if (pinned.includes(key)) setPinned(adjusted);
    else setOrder([...pinned, ...adjusted]);
  }

  return (
    <section class="timeline" aria-label="Health timeline">
      <div class="controls">
        <div class="date-picker">
          <button aria-label="Previous interval" onClick={() => step(-1)}>
            <Icon name="left" />
          </button>
          <label>
            <Icon name="calendar" size={16} />
            {label(end, { month: "short", day: "numeric", year: "numeric" })}
            <input
              type="date"
              aria-label="End date"
              value={date}
              max={dateKey(now)}
              min={dateKey(minTime)}
              onClick={(e) => {
                if (window.top === window) e.currentTarget.showPicker?.();
              }}
              onChange={(e) => select(e.currentTarget.value)}
            />
          </label>
          <button aria-label="Next interval" disabled={end >= now} onClick={() => step(1)}>
            <Icon name="right" />
          </button>
          <button class="today" onClick={() => move(now, span)}>
            Today
          </button>
        </div>
        <div class="scale">
          <button aria-label="Zoom out" onClick={() => zoom(2)}>
            <Icon name="minus" size={16} />
          </button>
          {scales.map(([name, value]) => (
            <button aria-pressed={Math.abs(span - value) < 1} onClick={() => move(end, value)}>
              {name}
            </button>
          ))}
          <button aria-label="Zoom in" onClick={() => zoom(0.5)}>
            <Icon name="plus" size={16} />
          </button>
        </div>
        <button class="custom" aria-pressed={edit} onClick={() => setEdit(!edit)}>
          <Icon name="lanes" size={17} />
          {edit ? "Done" : "Lanes"}
        </button>
      </div>
      <div class="river">
        <div class="labels">
          <div ref={lane} class="measure" />
          <div class="cap" style={{ height: top }}>
            <span>{end === now ? "Today" : "Selected day"}</span>
            <a href="/activities">
              <Icon name="walk" /> Activities
              <Icon name="arrow" size={13} />
            </a>
          </div>
          {rows.map(([key, h]) => {
            const info = lanes[key],
              pin = pinned.includes(key);
            return (
              <div class="track" key={key} style={{ height: h, "--tone": info.color }}>
                {edit ? (
                  <div class="edit">
                    <span>{info.name}</span>
                    <div>
                      <button
                        aria-label={"Pin " + info.name}
                        aria-pressed={pin}
                        onClick={() => setPinned(pin ? pinned.filter((k) => k !== key) : [...pinned, key])}
                      >
                        <Icon name="pin" size={15} />
                      </button>
                      {[-1, 1].map((d) => (
                        <button
                          aria-label={"Move " + info.name + (d < 0 ? " up" : " down")}
                          onClick={() => reorder(key, d)}
                        >
                          <Icon name={d < 0 ? "up" : "down"} />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <button class="lane-title" onClick={() => inspect(key)}>
                    <Icon name={key} size={20} />
                    <span>
                      {key === "heart" && detailed(key, span, samples) ? "Heart rate" : info.name}
                      {pin && <Icon name="pin" size={12} />}
                    </span>
                    {!folded.includes(key) && (
                      <strong>
                        {measure(key, row?.[key])}{" "}
                        <small>
                          {info.unit}
                          {key === "heart" && detailed(key, span, samples) && " rest"}
                        </small>
                      </strong>
                    )}
                  </button>
                )}
                <button
                  class="fold"
                  aria-label={"Toggle " + info.name}
                  aria-expanded={!folded.includes(key)}
                  onClick={() => setFolded(folded.includes(key) ? folded.filter((k) => k !== key) : [...folded, key])}
                >
                  <Icon name={folded.includes(key) ? "right" : "down"} size={15} />
                </button>
              </div>
            );
          })}
        </div>
        <div
          class="plot"
          ref={plot}
          tabIndex={0}
          role="group"
          aria-label="Timeline. Arrow keys scrub, plus and minus zoom, Escape clears the cursor."
          onKeyDown={(e) => {
            if (e.key === "Escape") setCursor(null);
            else if (e.key === "-" || e.key === "+") zoom(e.key === "+" ? 0.5 : 2, cursor ?? 1);
            else if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
              e.preventDefault();
              setCursor(clamp((cursor ?? 1) + (e.key === "ArrowRight" ? 1 : -1) * Math.min(0.05, day / span), 0, 1));
            }
          }}
          onPointerDown={(e) => {
            if ((e.target as Element).closest("button")) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pointers.current.set(e.pointerId, e.clientX);
            const [a, b] = [...pointers.current.values()];
            drag.current = { x: e.clientX, end, span, distance: b == null ? 0 : Math.abs(a! - b) };
            setCursor(clamp((e.clientX - e.currentTarget.getBoundingClientRect().left) / width, 0, 1));
          }}
          onPointerMove={(e) => {
            const left = e.currentTarget.getBoundingClientRect().left;
            if (pointers.current.has(e.pointerId)) {
              pointers.current.set(e.pointerId, e.clientX);
              const [a, b] = [...pointers.current.values()];
              const p = drag.current;
              if (b != null) {
                const next = clamp((p.span * p.distance) / Math.max(1, Math.abs(a! - b)), hour / 6, 1825 * day);
                move(p.end + (next - p.span) * (1 - ((a! + b) / 2 - left) / width), next, true);
              } else if (p.distance === 0 && Math.abs(e.clientX - p.x) > 3) {
                move(p.end - ((e.clientX - p.x) * p.span) / width, span, true);
              }
            } else setCursor(clamp((e.clientX - left) / width, 0, 1));
          }}
          onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
          onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setCursor(null);
          }}
          onDblClick={(e) =>
            !(e.target as Element).closest("button") &&
            zoom(0.25, (e.clientX - e.currentTarget.getBoundingClientRect().left) / width)
          }
        >
          <canvas ref={canvas} aria-hidden="true" />
          <span class="now">{end === now ? "NOW" : clock.format(end)}</span>
          <div class="events" style={{ height: top }}>
            {!markers.length && <span>No activities in this interval</span>}
            {markers.map((a) => (
              <button
                title={a.name + " · " + clock.format(a.ms)}
                aria-label={a.name + " " + a.date}
                onClick={() => inspect(a)}
                class={entryWidth < 40 ? "compact" : ""}
                style={{ left: position(a.ms) }}
              >
                <Icon name={a.type.includes("run") ? "run" : "walk"} size={16} />
                {entryWidth > 40 && (
                  <span>
                    {a.type === "walking" ? "Walk" : a.type === "running" ? "Run" : a.type.replaceAll("_", " ")}
                  </span>
                )}
              </button>
            ))}
          </div>
          {rows.map(([key, h]) => (
            <div class="band" style={{ height: h }}>
              {key === "sleep" &&
                span >= day &&
                span <= 8 * day &&
                sleep.map((night) => {
                  const left = Math.max(0, (night.start - start) / span);
                  const right = Math.min(1, (night.end - start) / span);
                  if (left >= right) return null;
                  return (
                    <button
                      class="night"
                      aria-label={"Zoom into sleep ending " + dateKey(night.end)}
                      onClick={() => focusNight(night)}
                      style={{ left: left * width, width: (right - left) * width }}
                    />
                  );
                })}
            </div>
          ))}
          {cursor != null && at != null && (
            <div class="scrub" style={{ left: cursor * width }}>
              <div
                role="status"
                class="readout"
                style={{
                  left:
                    clamp(cursor * width + (cursor > 0.55 ? -217 : 14), 0, Math.max(0, width - 200)) - cursor * width,
                }}
              >
                <b>
                  {label(at, { month: "short", day: "numeric" })} · {clock.format(at)} ET
                </b>
                {layout.map((k) => {
                  const fine = detailed(k, span, samples);
                  const value = fine ? (reading(samples![k]!, at, k) ?? "—") : measure(k, hovered?.[k]);
                  return (
                    <div>
                      <span style={{ color: lanes[k].color }}>
                        {fine && k === "heart" ? "Heart rate" : k === "load" ? "7-day load" : lanes[k].name}
                      </span>
                      <strong>
                        {value} {value !== "—" && k !== "load" && lanes[k].unit}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      <div class="guide">
        <div class="key">
          {stages.map((stage, i) => (
            <span>
              <i style={{ background: stageColors[i] }} />
              {stage}
            </span>
          ))}
        </div>
        {span >= day && detailed("sleep", span, samples) && (
          <span>
            <Icon name="sleep" size={15} /> Click a night to zoom
          </span>
        )}
        <span>
          <Icon name="cursor" size={15} /> Hover to read
        </span>
        <span>
          <Icon name="drag" size={16} /> Drag to pan
        </span>
        <span>
          <Icon name="mouse" size={15} /> Scroll to zoom
        </span>
        <small>Tap to read · Pinch to zoom</small>
      </div>
      {error && <p role="alert">Watch samples unavailable. Showing daily readings.</p>}
    </section>
  );
}
