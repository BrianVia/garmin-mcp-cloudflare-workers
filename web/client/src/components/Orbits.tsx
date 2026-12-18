import { useEffect, useRef, useState, useLayoutEffect } from "preact/hooks";
import { createScene } from "../lib/orrery";
import { display, type Metric } from "../lib/signals";
import { formatDate } from "../lib/format";

function History({ metric }: { metric: Metric }) {
  const [hover, setHover] = useState(13);
  const { history, color, unit, mean } = metric;
  const max = Math.max(...history.map(p => p.value ?? 0), 1);
  const day = history[hover]!;
  return (
    <div class="history">
      <div class="row-between"><span>Last 14 days</span><b>{formatDate(day.day)} · {display(day.value, unit)}</b></div>
      <div class="columns" onMouseLeave={() => setHover(13)} onFocusOut={() => setHover(13)}>
        {history.map(({day, value}, i) =>
          <button aria-label={formatDate(day) + " " + display(value, unit)} key={day}
            onFocus={() => setHover(i)} onPointerEnter={() => setHover(i)} onClick={() => setHover(i)}>
            <span style={{ height: (value == null ? 0 : value / max * 100) + "%", background: color,
              opacity: i === hover ? 1 : .46 }} />
          </button>
        )}
        {mean != null && <i style={{ bottom: mean / max * 100 + "%" }} />}
      </div>
      <div class="row-between"><span>{formatDate(history[0]!.day)}</span><span>{formatDate(history[13]!.day)}</span></div>
    </div>
  );
}

export function Orbits({ planets }: { planets: Metric[] }) {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof createScene>>();
  const [selected, setSelected] = useState(-1);
  const [paused, setPaused] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const metric = planets[selected];

  useLayoutEffect(() => {
    scene.current = createScene(root.current!, planets);
    return () => scene.current?.dispose();
  }, [planets]);
  useLayoutEffect(() => {
    scene.current?.focus(selected);
    scene.current?.pause(paused);
  }, [selected, paused, planets]);

  function leave() {
    setSelected(-1);
    requestAnimationFrame(() => root.current?.querySelectorAll<HTMLButtonElement>(".satellite")[selected]?.focus({ preventScroll: true }));
  }
  useEffect(() => {
    if (selected < 0) return;
    back.current?.focus({ preventScroll: true });
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") leave(); };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [selected]);

  return (
    <div class={"orbits" + (metric ? " inspecting" : "")} ref={root}>
      <canvas aria-label="Drag or use the arrow keys to orbit. Select a planet for history." tabIndex={metric ? -1 : 0}
        onKeyDown={e => {
          if (!e.key.startsWith("Arrow")) return;
          e.preventDefault();
          scene.current?.rotate(e.key === "ArrowLeft" ? -20 : e.key === "ArrowRight" ? 20 : 0,
            e.key === "ArrowUp" ? -20 : e.key === "ArrowDown" ? 20 : 0);
        }}
        onPointerDown={e => {
          if (metric) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointer.current = { x: e.clientX, y: e.clientY };
          scene.current?.drag(true);
        }}
        onPointerMove={e => {
          if (!pointer.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          scene.current?.rotate(e.clientX - pointer.current.x, e.clientY - pointer.current.y);
          pointer.current = { x: e.clientX, y: e.clientY };
        }}
        onLostPointerCapture={() => { pointer.current = null; scene.current?.drag(false); }}
      />
      {planets.map((m, i) => (
        <button key={m.key} class="satellite"
          onPointerEnter={e => { if (e.pointerType === "mouse") scene.current?.hover(true); }}
          onPointerLeave={() => scene.current?.hover(false)}
          onClick={() => setSelected(i)} style={{ "--planet": m.color }}>
          <span class="hit" />
          <span>{m.name}{i === 4 && <small> · 7d</small>}</span>
          <strong>{display(m.value, m.unit === "h" ? "h" : "")}
            {m.unit && m.unit !== "h" && m.value != null && <small> {m.unit}</small>}
          </strong>
        </button>
      ))}
      {metric ? (
        <section class="inspector" style={{ "--planet": metric.color }}>
          <button class="return" onClick={leave} ref={back}>← &nbsp; Back to orbit</button>
          <h2>{metric.name}{metric.key === "load" && " · 7 days"}</h2>
          <strong>{display(metric.value, metric.unit)}</strong>
          <p>{metric.mean == null ? "No baseline yet" :
            "Previous 7 days · " + display(metric.mean, metric.unit) + " average" +
            (metric.count < 7 ? " (" + metric.count + " recorded)" : "")}</p>
          <History metric={metric} />
          <a href={metric.href}>{metric.key === "load" ? "See activities" : "Full report"} &nbsp; ↗</a>
        </section>
      ) : (
        <div class="tools">
          <span>Drag to rotate</span>
          <button aria-label="Reset camera" title="Reset camera" onClick={() => scene.current?.reset()}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
              <path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>
            </svg>
          </button>
          <button class="pause" aria-label={paused ? "Play orbits" : "Pause orbits"} title={paused ? "Play" : "Pause"} onClick={() => setPaused(!paused)}>
            <svg width="15" height="15" viewBox="0 0 20 20" fill="currentColor">
              <path d={paused ? "M5 2L18 10L5 18Z" : "M4 3h4v14H4zM12 3h4v14h-4z"}/>
            </svg>
          </button>
          <details>
            <summary aria-label="How to read the orbits">?</summary>
            <p>Choose a planet for its history. Each orbit compares one reading with its previous seven days. Higher values move farther and faster, and appear larger and brighter. Dots trace earlier readings. Training load sums seven days of activities.</p>
          </details>
        </div>
      )}
    </div>
  );
}
