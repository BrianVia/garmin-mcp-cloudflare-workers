import { useLayoutEffect, useRef } from "preact/hooks";

// Project a height field in strips from back to front for hidden-line removal.
function landscape(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * scale;
  canvas.height = h * scale;
  ctx.scale(scale, scale);
  const cx = w * 0.742,
    cy = h * 0.375,
    r = Math.min(h * 0.255, w * 0.14);
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.4);
  glow.addColorStop(0, "#ff8e22");
  glow.addColorStop(0.45, "#963316");
  glow.addColorStop(1, "#2b110900");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  let seed = 420;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < w * 0.65; i++) {
    const x = random() * w,
      y = random() * h * 0.7;
    ctx.fillStyle = "rgba(255,186,105," + random() * 0.8 + ")";
    ctx.fillRect(x, y, 1.3, 1.3);
    if (i % 41 === 0) {
      ctx.fillRect(x - 3, y, 7, 1);
      ctx.fillRect(x, y - 3, 1, 7);
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const sun = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  sun.addColorStop(0, "#fff2ac");
  sun.addColorStop(0.45, "#ffac34");
  sun.addColorStop(1, "#ff4012");
  ctx.fillStyle = sun;
  for (let i = 0; i < 20; i++) {
    ctx.fillRect(cx - r, cy - r + (i * r) / 10, 2 * r, (r / 10) * (1.05 - (i / 20) ** 1.6 * 0.86));
  }
  ctx.restore();
  const peak = (x: number, width: number) => Math.exp(-((x / width) ** 2));
  let previous: [number, number][] = [];
  for (let row = 0; row < 62; row++) {
    const z = row / 53;
    const y = 0.55 + z * z * 0.65;
    const points: [number, number][] = [];
    for (let col = -80; col <= 80; col++) {
      const x = col * (0.006 + z * z * 0.011);
      const ripple =
        Math.sin(x * 44 + z * 11) * 0.08 + Math.sin(x * 110 - z * 14) * 0.04 + Math.sin(225 * x + z * 9) * 0.025;
      const ridge =
        peak(x + 0.19 + z * 0.18, 0.11) * (0.335 - 0.25 * z) +
        peak(x - 0.23 + z * 0.09, 0.095) * 0.32 +
        peak(x + 0.055 - z * 0.18, 0.08) * z * 0.1 +
        peak(x + 0.4 - z * 0.12, 0.08) * 0.23;
      const height = (ridge * (1 + ripple * 1.9) + ripple * 0.17) * (0.8 + Math.sin(13 * z + x * 8) * 0.26);
      points.push([cx + x * w, h * (y - height)]);
    }
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(w, h * 2);
    ctx.lineTo(-w, h * 2);
    ctx.closePath();
    ctx.fillStyle = "#130e0a";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,118,35," + (0.82 - 0.5 * z) + ")";
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.beginPath();
    previous.forEach(([x, y], i) => {
      ctx.moveTo(x, y);
      ctx.lineTo(...points[i]!);
    });
    previous = points;
    ctx.strokeStyle = "rgba(255,111,26," + (0.36 + 0.18 * z) + ")";
    ctx.lineWidth = 0.72;
    ctx.stroke();
  }
}

export function Terrain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const resize = new ResizeObserver(() => landscape(canvas));
    resize.observe(canvas);
    return () => resize.disconnect();
  }, []);
  return <canvas class="terrain" aria-hidden="true" ref={ref} />;
}
