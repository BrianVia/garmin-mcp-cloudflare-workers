import { useEffect, useRef, useState } from "preact/hooks";
import { dayWindow, timeET, trace, type Sample } from "../lib/monitor";
import { Icon, type SymbolName } from "./Icon";

interface Channel {
  name: string;
  icon: SymbolName;
  color: string;
  href: string;
  unit: string;
  summary: string;
  points: Sample[];
  fallback?: number;
}

export function Replay({ day, channels }: { day: string; channels: Channel[] }) {
  const { start, duration } = dayWindow(day);
  const plots = channels.map(c => trace(c.points, start, duration));
  const first = Math.min(...plots.map(p => p.first ?? Infinity));
  const last = Math.max(...plots.map(p => p.last ?? -Infinity));
  const available = first < last;
  const [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [speed, setSpeed] = useState(3600);
  const position = useRef(available ? first + (last - first) * 0.53 : start);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!available) return;
    const el = root.current!;
    const dots = el.querySelectorAll<HTMLElement>(".probe");
    const numbers = el.querySelectorAll<HTMLElement>(".reading");
    const clock = el.querySelector<HTMLElement>(".position")!;
    const cursor = el.querySelector<HTMLElement>(".cursor")!;
    const slider = el.querySelector("input")!;
    function paint(ts: number) {
      position.current = ts;
      cursor.style.transform = `translateX(${(ts - start) / duration * 100}%)`;
      const time = timeET(ts);
      if (time !== clock.textContent) {
        clock.textContent = time;
        slider.value = String(ts);
        slider.setAttribute("aria-valuetext", time + " ET");
      }
      plots.forEach((plot, i) => {
        const p = plot.at(ts);
        const dot = dots[i]!;
        dot.toggleAttribute("hidden", !p);
        if (p) dot.style.transform = `translateY(${p.y}%)`;
        const value = String(p?.value ?? "—");
        if (numbers[i]!.textContent !== value) numbers[i]!.textContent = value;
      });
    }
    let frame = 0;
    let previous = 0;
    function tick(now: number) {
      const next = Math.max(first, position.current + (previous ? now - previous : 0) * speed);
      previous = now;
      paint(next > last ? first : next);
      frame = requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(frame);
      previous = 0;
      if (playing && !document.hidden) frame = requestAnimationFrame(tick);
    }
    function scrub() {
      cancelAnimationFrame(frame);
      setPlaying(false);
      paint(slider.valueAsNumber);
    }
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const pause = () => { if (motion.matches) setPlaying(false); };
    motion.addEventListener("change", pause);
    slider.addEventListener("input", scrub);
    document.addEventListener("visibilitychange", resume);
    paint(position.current);
    resume();
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", pause);
      slider.removeEventListener("input", scrub);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [playing, speed, channels]);

  const hours = duration / 3600000;
  return <section class="scope module" ref={root} aria-label="Telemetry replay">
    <div class="module-head">
      <h2><Icon name="pulse" />{available ? hours + "h replay" : "Daily summary"}</h2>
      {available && <span class="hint">Drag a trace to inspect</span>}
      {available && <div class="transport">
        <span class="position" />
        <button title="Restart replay" aria-label="Restart replay" onClick={() => {
          position.current = first;
          setPlaying(true);
        }}><Icon name="restart" size={15} /></button>
        <button class="toggle" aria-label={playing ? "Pause replay" : "Play replay"} onClick={() => setPlaying(!playing)}>
          <Icon name={playing ? "pause" : "play"} size={15} />{playing ? "Pause" : "Play"}
        </button>
        <select aria-label="Replay speed" value={speed} onChange={e => setSpeed(Number(e.currentTarget.value))}>
          {[300, 900, 1800, 3600, 7200].map(s => <option value={s}>{s}×</option>)}
        </select>
      </div>}
    </div>
    <div class="channels">
      {channels.map((c, i) => {
        const plot = plots[i]!;
        return <div key={c.name} class="channel" style={{ "--tone": c.color }}>
          <a class="readout" href={c.href}>
            <h3><Icon name={c.icon} size={16} />{c.name}</h3>
            <div><strong class="reading">{available ? "—" : c.fallback ?? "—"}</strong> <small>{c.unit}</small></div>
            <span>{c.summary}</span>
          </a>
          <div class="trace">
            {plot.segments.length ? <>
              <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
                <defs><linearGradient id={c.icon} x1="0" x2="0" y1="0" y2="1">
                  <stop stop-color="currentColor" stop-opacity=".23" />
                  <stop offset="1" stop-color="currentColor" stop-opacity=".012" />
                </linearGradient></defs>
                {plot.segments.map(segment => <g>
                  <polygon points={`${segment[0]!.split(",")[0]},100 ${segment.join(" ")} ${segment.at(-1)!.split(",")[0]},100`} fill={`url(#${c.icon})`} />
                  <polyline points={segment.join(" ")} stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" fill="none" />
                </g>)}
              </svg>
              <span>{plot.high}</span><span>{plot.low}</span>
            </> : <small>No intraday samples</small>}
          </div>
        </div>;
      })}
      {available && <div class="overlay">
        <div class="cursor" aria-hidden="true">
          {channels.map(c => <div class="probe" style={{ color: c.color }} />)}
        </div>
        <input title="Drag to inspect · arrows move one minute · space toggles replay" aria-label="Scrub telemetry" type="range" min={start} max={start + duration - 1} step={60000}
          onKeyDown={e => { if (e.key === " ") { e.preventDefault(); setPlaying(!playing); } }} />
      </div>}
    </div>
    <div class="axis"><span>TIME · ET</span><div>
      {Array.from({ length: 7 }, (_, i) => <span>{i === 6 ? "24:00" : timeET(start + duration * i / 6)}</span>)}
    </div></div>
  </section>;
}
