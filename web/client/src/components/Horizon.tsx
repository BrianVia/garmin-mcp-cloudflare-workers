import { useEffect, useRef } from "preact/hooks";
import { Icon } from "./Icon";

// Draw the synthetic terrain once. Only the composited layer moves between days.
function drawTerrain(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  const ink = getComputedStyle(canvas).color;
  const peak = (x: number, width: number) => Math.exp(-((x / width) ** 2));
  let last: number[] = [];
  let previousStep = 0;
  for (let row = 0; row < 64; row++) {
    const depth = (Math.exp(row / 19) - 1) / 16;
    const step = 9 + depth * 22;
    const y = 205 + depth * 250;
    const heights: number[] = [];
    for (let col = -110; col <= 110; col++) {
      const x = col * step;
      const u = x / (1 + depth * .55);
      const ridge = 120 * peak(u - 451, 135) + 78 * peak(u - 239, 92)
        + 150 * peak(u + 514, 148) + 85 * peak(u + 304, 95) + 95 * peak(Math.abs(u) - 740, 92);
      const ripple = .76 + .16 * Math.sin(u * .042 + row * .12) +
        .08 * Math.sin(u * .099 - row * .09) + .05 * Math.cos(u * .19 + row * .16);
      const height = ridge * ripple * (1 + .16 * Math.sin(row * .32)) * Math.max(0, 1 - depth * .84);
      heights.push(y - height);
    }
    ctx.beginPath();
    heights.forEach((h, i) => ctx.lineTo(900 + (i - 110) * step, h));
    ctx.lineTo(1900, 600);
    ctx.lineTo(-100, 600);
    ctx.fillStyle = "#030806";
    ctx.fill();
    if (row % 2 === 0 && row < 32) {
      ctx.lineWidth = .8;
      ctx.strokeStyle = ink;
      ctx.globalAlpha = .36;
      ctx.stroke();
    }
    ctx.beginPath();
    heights.forEach((h, i) => {
      const x = 900 + (i - 110) * step;
      if (last.length) {
        ctx.moveTo(900 + (i - 110) * previousStep, last[i]!);
        ctx.lineTo(x, h);
      }
      if (i) { ctx.moveTo(x - step, heights[i-1]!); ctx.lineTo(x, h); }
    });
    ctx.lineWidth = .83;
    ctx.strokeStyle = ink;
    ctx.globalAlpha = .26 + depth * .16;
    ctx.stroke();
    ctx.globalAlpha = 1;
    last = heights;
    previousStep = step;
  }
}

function Terrain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    function paint() {
      const canvas = ref.current!;
      canvas.getContext("2d")!.reset();
      drawTerrain(canvas);
    }
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return <canvas ref={ref} width="3600" height="1200" aria-hidden="true" />;
}

function Instrument({ battery = false, value, average, date }: {
  battery?: boolean; value?: number; average?: boolean; date: string;
}) {
  const n = value == null ? null : Math.round(value);
  return <a class={battery ? "instrument right" : "instrument left"} href={`/${battery ? "stress" : "heart-rate"}?date=${date}`}>
    <span class="instrument-name"><Icon name={battery ? "battery" : "heart"} size={22} />{battery ? "Body battery" : "Heart rate"}</span>
    <div class="ruler" aria-hidden="true">
      {n != null && Array.from({ length: 33 }, (_, i) => {
        const tick = Math.round(n / 2) * 2 + (i - 16) * 2;
        if (Math.abs(tick - n) <= 9 || tick < 0 || (battery && tick > 100)) return null;
        return <i key={tick} class={tick % 10 ? "" : "major"} style={{ top: 50 + (n - tick) * 1.65 + "%" }}>
          {tick % 10 === 0 && <span>{tick}</span>}
        </i>;
      })}
    </div>
    <div class="readout">{n ?? "—"}<small>{battery ? "%" : "BPM"}</small></div>
    <small>{n == null ? "No reading" : average ? "Day average" : "Last reading"}</small>
  </a>;
}

export function Horizon({ score, delta, date, pulse, battery, average, level }: {
  score?: number; delta: number | null; date: string; pulse?: number; battery?: number; average: boolean; level?: string;
}) {
  const roll = Math.max(-7, Math.min(7, (delta ?? 0) * -.42));
  const pitch = ((score ?? 50) - 50) * .14;
  return <section class="horizon" aria-label="Flight instruments">
    <div class="attitude" style={{ transform: `translateY(${pitch}%) rotate(${roll}deg)` }} aria-hidden="true">
      <Terrain />
      <div class="level-line" />
      <div class="ladder">
        {[-10,-5,5,10,15].map(t => <div key={t} style={{ top: `${50 - t * 2.18}%` }} class={t < 0 ? "negative" : ""}>
          <span>{t}</span><span>{t}</span>
        </div>)}
      </div>
    </div>
    <Instrument value={pulse} average={average} date={date} />
    <Instrument battery value={battery} date={date} />
    <a class="readiness" href={`/training?date=${date}`}>
      <h1>Readiness</h1>
      <strong aria-live="polite">{score ?? "—"}</strong>
      <span>{level?.replaceAll("_", " ") || (score == null ? "No score" : "Out of 100")}</span>
    </a>
    <svg class="flight-path" aria-hidden="true" viewBox="0 0 290 50" fill="none" stroke="currentColor" stroke-width="2.5">
      <path d="M0 27h53l8 8 8-8h61m30 0h61l8 8 8-8h53M145 0v12" />
      <circle cx="145" cy="27" r="15" /><circle cx="145" cy="27" r="1.5" />
    </svg>
    <div class="change">{delta == null ? "No comparison" : <>{delta > 0 ? "▲ +" : delta < 0 ? "▼ " : ""}{delta} vs yesterday</>}</div>
  </section>;
}
