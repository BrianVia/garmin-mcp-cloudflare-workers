import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { formatDate } from "../lib/format";
import { metrics, value, type Day, type Metric } from "./data";

// The bright ridge follows actual samples. Receding contours give it depth.
function paint(canvas: HTMLCanvasElement, rows: Day[], key: Metric) {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  const values = rows.map(d => d[key]).filter((n): n is number => n != null && n >= 0);
  if (!values.length || !w || !h) return;
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  const x = (i: number) => 10 + i * (w - 20) / (rows.length - 1);
  const y = (v: number) => h * (.62 - (span ? (v - min) / span : .5) * .49);
  const tint = metrics[key][2];
  const sky = ctx.createLinearGradient(0, 0, w, h * .45);
  sky.addColorStop(0, "#6571ff");
  sky.addColorStop(.4, "#439aff");
  sky.addColorStop(.78, tint);
  sky.addColorStop(1, "#82fff6");
  ctx.strokeStyle = "#a4dfff33";
  ctx.setLineDash([2, 5]);
  for (let i = 0; i < rows.length; i++) {
    ctx.beginPath();
    ctx.moveTo(x(i), 0);
    ctx.lineTo(x(i), h);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = sky;
  ctx.globalCompositeOperation = "lighter";
  for (let line = 52; line >= 0; line--) {
    const depth = line / 52;
    let previous: number | undefined;
    ctx.beginPath();
    rows.forEach((row, i) => {
      const v = row[key];
      if (v == null || v < 0) { previous = undefined; return; }
      const crest = y(v);
      const height = crest + depth * (h * 1.08 - crest) +
        Math.sin(depth * Math.PI) * h * .13 * Math.sin(i * 1.05 + depth * 5);
      if (previous == null) ctx.moveTo(x(i), height);
      else {
        const mid = (x(i - 1) + x(i)) / 2;
        ctx.bezierCurveTo(mid, previous, mid, height, x(i), height);
      }
      previous = height;
    });
    ctx.globalAlpha = line ? .52 * (1 - depth) ** 1.35 : 1;
    ctx.lineWidth = line ? .8 : 2;
    if (!line) { ctx.shadowBlur = 10; ctx.shadowColor = tint; }
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = "source-over";
  rows.forEach((row, i) => {
    const v = row[key];
    if (v == null || v < 0) return;
    const last = i === rows.length - 1;
    if (last) {
      ctx.strokeStyle = tint;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x(i), y(v));
      ctx.lineTo(x(i), h);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x(i), y(v), last ? 5 : 2.5, 0, 2 * Math.PI);
    ctx.fillStyle = "#f0ffff";
    ctx.fill();
    if (last) {
      ctx.beginPath();
      ctx.arc(x(i), y(v), 9, 0, 2 * Math.PI);
      ctx.stroke();
    }
  });
}

export function Terrain({ rows, metric, select }: { rows: Day[]; metric: Metric; select: (day: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const active = hover == null ? null : rows[hover];
  const index = (clientX: number) => {
    const box = canvas.current!.getBoundingClientRect();
    return Math.min(rows.length - 1, Math.max(0, Math.round((clientX - box.left - 10) / (box.width - 20) * (rows.length - 1))));
  };
  useLayoutEffect(() => {
    const el = canvas.current!;
    const observer = new ResizeObserver(() => paint(el, rows, metric));
    observer.observe(el);
    return () => observer.disconnect();
  }, [rows, metric]);
  return <div class="terrain">
    <canvas ref={canvas} aria-label={metrics[metric][0] + " by date"}
      onPointerMove={e => setHover(e.buttons ? null : index(e.clientX))}
      onPointerLeave={() => setHover(null)}
      onClick={e => select(rows[index(e.clientX)]!.day)} />
    {active && <span class="plotTip" style={{ left: `clamp(58px, ${hover! / (rows.length - 1) * 100}%, 100% - 58px)` }}>
      {formatDate(active.day)} · {value(active[metric], metric)}
    </span>}
    <div class="axis">{[0, .25, .5, .75, 1].map(t => {
      const day = rows[Math.round((rows.length - 1) * t)]!;
      return <span>{formatDate(day.day)}</span>;
    })}</div>
  </div>;
}
