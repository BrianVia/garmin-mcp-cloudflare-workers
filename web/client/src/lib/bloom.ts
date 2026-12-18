export type Day = {
  date: string;
  quality: string | null;
  level: string | null;
  feedback_short: string | null;
  status: string | null;
} & Record<"readiness" | "recovery_time" | "battery" | "wake" | "charged" | "drained" |
  "sleep" | "deep" | "rem" | "hrv" | "baseline_low" | "baseline_upper" | "resting" |
  "stress" | "load" | "steps" | "daily_step_goal" | "calories" | "active_kilocalories" |
  "average_spo2" | "floors_ascended" | "intensity" | "intensity_minutes_goal", number | null>;

const { sin, cos, PI } = Math;
const tau = PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function traits(day: Day) {
  const seed = Date.parse(day.date) / 86400000;
  const rest = day.sleep ? clamp(((day.rem ?? 0) + (day.deep ?? 0)) / day.sleep * 2) : .5;
  return {
    seed,
    calm: .5 * rest + (day.quality?.startsWith("POSITIVE") ? .5 : day.quality ? 0 : .25),
    energy: clamp((day.battery ?? 50) / 100),
    stress: clamp((day.stress ?? 25) / 65),
    fluid: clamp((day.hrv ?? 50) / 100),
  };
}

export type Traits = ReturnType<typeof traits>;

// Fibres, cilia and pollen share the same seeded Bézier surface.
export function paint(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, t: Traits, small = false, plane?: number) {
  const { seed, calm, stress, energy, fluid } = t;
  const phase = seed * 2.4;
  let state = seed | 0;
  const rand = () => ((state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296);
  const size = ctx.canvas.width;
  ctx.setTransform(size / 800, 0, 0, size / 800, size / 2, size / 2);
  ctx.clearRect(-400, -400, 800, 800);
  ctx.globalCompositeOperation = "lighter";
  const hue = 55 * sin(phase + 1) - 55 * (1 - calm);
  const angle = phase * .31;
  const spectrum = 1 - .6 * cos(seed * 1.45) ** 2;
  const light = (.53 + energy * .7) * (small ? 4 : 1);
  const colors = [182, 198, 225, 250, 282, 328, 358, 27];
  function color(a: number, lum = 64) {
    const x = clamp(.5 + spectrum * (.45 * sin(a + .84) + .12 * sin(a * 3 + phase))) * 6.99;
    const i = Math.floor(x);
    const h = colors[i]! + ((colors[i + 1]! - colors[i]! + 360) % 360) * (x - i);
    return `hsl(${h + hue}, 95%, ${lum}%)`;
  }
  const folds = 3 + Math.floor(fluid * 4);
  const count = small ? 390 : 3600;
  for (let i = plane ?? 0; i < count; i += plane == null ? 1 : 3) {
    const a = tau * i / count;
    const u = a + angle;
    const curl = sin(folds * a + phase);
    const bump = sin(3 * a + phase * .7);
    const flutter = stress * (sin(13 * a + phase) + .44 * cos(21 * a - phase));
    const layer = i % 3;
    const radius = (1 - layer * .21) * (238 + 49 * bump + 37 * curl + 19 * sin(7 * a + .9) + 26 * flutter) * (.92 + .12 * energy);
    const torsion = .41 * sin(a * 4 - phase + layer) + .3 * cos(2 * a + phase) + .09 * flutter;
    const theta = u + .55 * layer + .15 * cos(3 * a + phase) + .05 * flutter;
    const x = radius * cos(theta);
    const y = radius * sin(theta);
    const b = u + layer * .27 - .93 - .7 * fluid + .23 * bump;
    const c = theta + torsion;
    const x0 = (19 + 16 * sin(a * 6)) * cos(b), y0 = (17 + 12 * cos(a * 4)) * sin(b);
    const x1 = 132 * cos(b + torsion), y1 = 143 * sin(b + torsion);
    const x2 = radius * 1.33 * cos(c), y2 = radius * 1.34 * sin(c);
    const pigment = color(u, 70 + 8 * cos(a * 6));
    ctx.strokeStyle = pigment;
    ctx.globalAlpha = Math.min(1, light * (.094 + rand() ** 4 * .34) * (1 - layer * .26));
    ctx.lineWidth = small ? 1.5 : .58;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x1, y1, x2, y2, x, y);
    ctx.stroke();
    if (layer === 0 && !small && i % 9 === 0) {
      ctx.lineWidth = .7;
      ctx.globalAlpha = .18;
      ctx.beginPath();
      ctx.moveTo(x1 * .55, y1 * .55);
      const length = 1.02 + .22 * rand();
      ctx.bezierCurveTo(x2 * 1.2, y2 * 1.2, x, y, x * length, y * length);
      ctx.stroke();
      ctx.fillStyle = pigment;
      ctx.globalAlpha = .65;
      ctx.beginPath();
      ctx.arc(x * length, y * length, rand() ** 3 * 2 + .5, 0, tau);
      ctx.fill();
    }
    if (!small) {
      ctx.fillStyle = pigment;
      for (let j = 0; j < 7; j++) {
        const f = rand(), g = 1 - f;
        const spread = rand() ** 2 * (j === 0 ? 360 : 37);
        const dx = g*g*g*x0 + 3*g*g*f*x1 + 3*g*f*f*x2 + f*f*f*x + spread * (rand() - .5);
        const dy = g*g*g*y0 + 3*g*g*f*y1 + 3*g*f*f*y2 + f*f*f*y + spread * (rand() - .5);
        const r = .55 + 1.55 * rand() ** 7;
        ctx.globalAlpha = rand() ** 2 * .65;
        ctx.fillRect(dx, dy, r, r);
      }
    }
  }
  if (plane != null && plane !== 2) return;
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 120);
  glow.addColorStop(0, "#ffeab3");
  glow.addColorStop(.15, "#ff976d99");
  glow.addColorStop(.5, "#ff7f5830");
  glow.addColorStop(1, "#ff387000");
  ctx.globalAlpha = 1;
  ctx.fillStyle = glow;
  ctx.fillRect(-120,-120,240,240);
}
