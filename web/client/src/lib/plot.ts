import { clock, dateKey, day, eastern, hour, label, lanes, type Lane, type Point, type Series } from "./river";

export const stageColors = ["#7261ee", "#9c86ff", "#d5c3ff", "#f9ce96"];
export function detailed(key: Lane, span: number, samples?: Partial<Series>) {
  return !!samples?.[key]?.length && span <= (key === "hrv" ? 2 : 8) * day;
}

export function drawChart(
  canvas: HTMLCanvasElement,
  start: number,
  end: number,
  rows: [Lane, number][],
  daily: Series,
  samples: Partial<Series> | undefined,
  top: number,
  ticks: number[],
) {
  const c = canvas.getContext("2d")!;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  const span = end - start;
  const x = (ms: number) => ((ms - start) / span) * w;
  c.font = w < 500 ? "11px Inter" : "500 12px Inter";
  for (let i = 0; i < ticks.length - 1; i++) {
    const step = (x(ticks[i + 1]!) - x(ticks[i]!)) / 6;
    c.fillStyle = "#a3c9ff35";
    for (let j = 1; j < 6; j++) c.fillRect(Math.round(x(ticks[i]!) + j * step), 28, 1, 3);
  }
  for (const ms of ticks) {
    const xx = Math.round(x(ms));
    c.fillStyle = "#a3c9ff15";
    c.fillRect(xx, 31, 1, h);
    c.fillStyle = "#b0cbee55";
    c.fillRect(xx, 25, 1, 6);
    if (xx < 2 || xx > w - 108) continue;
    c.fillStyle = "#adbed5";
    const text =
      span < 2 * day
        ? clock.format(ms).replace(":00", "")
        : span >= 155 * day
          ? label(ms, { month: "short", year: "2-digit" })
          : label(ms, span < 9 * day ? { weekday: "short", day: "numeric" } : { month: "short", day: "numeric" });
    c.fillText(span < 2 * day ? text : text.replace(/^(\d+) (\w+)$/, "$2 $1"), xx + 6, 18);
  }

  let offset = top;
  for (const [key, height] of rows) {
    const color = lanes[key].color;
    const fine = detailed(key, span, samples);
    const points = fine ? samples![key]! : daily[key];
    const strip = height < 45;
    const base = offset + height - (strip ? 7 : 9);
    const range = height - (strip ? 14 : 20);
    c.save();
    c.beginPath();
    c.rect(0, offset, w, height);
    c.clip();
    offset += height;
    const visible = points.filter((p) => (p[2] ?? p[0]) >= start && p[0] <= end);
    const max = Math.max(1, ...visible.map((p) => p[1]));
    const gradient = c.createLinearGradient(0, base - range, 0, base);
    gradient.addColorStop(0, color + "65");
    gradient.addColorStop(1, color + "02");
    if (key === "load" && span < 2 * day) {
      const days = points.filter((p) => Math.abs(p[0] - start) < span + day);
      const peak = Math.max(1, ...days.map((p) => p[1]));
      for (const [ms, load] of days) {
        const from = eastern(dateKey(ms));
        const to = eastern(dateKey(from + 30 * hour));
        const y = base - (range * load) / peak;
        c.fillStyle = gradient;
        c.fillRect(x(from), y, x(to) - x(from), base - y);
        c.fillStyle = color;
        c.fillRect(x(from), y, x(to) - x(from), 2);
        if (!strip && x(to) - Math.max(x(from), 0) >= 90)
          c.fillText(Math.round(load) + " · 7-day load", Math.max(0, x(from)) + 12, y + 18);
      }
    } else if (fine && key === "sleep") {
      const stageH = range / 4;
      for (const [ms, level, to] of visible) {
        const left = x(ms),
          width = Math.max(1.2, x(to!) - left);
        c.fillStyle = "#9476ff18";
        c.fillRect(left, base - range, width, range);
        c.fillStyle = stageColors[level] ?? color;
        c.beginPath();
        c.roundRect(left, base - (level + 1) * stageH, width + 0.3, stageH + 0.3, 2);
        c.fill();
        c.fillStyle = color + "85";
        c.fillRect(left, base - (level + 1) * stageH, 0.75, stageH * (level + 1));
      }
    } else if (fine && key === "stress") {
      const width = Math.max(1, (w * 2.5 * 60000) / span);
      for (const [ms, v] of visible) {
        c.fillStyle = v > 50 ? "#ff9748" : v > 25 ? "#ffb153" : "#ffbd6799";
        c.fillRect(x(ms), base, width, -Math.max(1, (range * v) / 100));
      }
    } else if (!fine && (key === "sleep" || key === "stress" || (key === "load" && span > 8 * day))) {
      const width = Math.max(1, Math.min(((w * day) / span) * 0.65, 35));
      for (const [ms, v] of visible) {
        const bar = (range * v) / max;
        c.fillStyle = color + "aa";
        c.beginPath();
        c.roundRect(x(ms) - width / 2, base - bar, width, bar, 2);
        c.fill();
      }
    } else {
      const floor =
        key === "battery" || key === "load" ? 0 : Math.max(0, Math.min(max, ...visible.map((p) => p[1])) - 4);
      const ceil = key === "battery" ? 100 : Math.max(floor + 12, max);
      const y = (v: number) => base - ((v - floor) * range) / (ceil - floor);
      const line = (group: Point[]) => {
        if (!group.length) return;
        const first = group[0]!,
          last = group.at(-1)!;
        c.beginPath();
        c.moveTo(x(first[0]), y(first[1]));
        let prev = first;
        for (const p of group) {
          if (!fine && span <= 31 * day) {
            const mid = (x(prev[0]) + x(p[0])) / 2;
            c.bezierCurveTo(mid, y(prev[1]), mid, y(p[1]), x(p[0]), y(p[1]));
          } else c.lineTo(x(p[0]), y(p[1]));
          prev = p;
        }
        c.strokeStyle = color;
        c.lineWidth = fine && key !== "battery" ? 1.15 : 2;
        c.lineJoin = "round";
        c.stroke();
        c.lineTo(x(last[0]), base);
        c.lineTo(x(first[0]), base);
        c.fillStyle = gradient;
        c.fill();
        if ((!fine && span <= 31 * day) || group.length === 1) {
          for (const [ms, value] of group) {
            c.beginPath();
            c.arc(x(ms), y(value), (w * day) / span > 45 ? 3.3 : 1.8, 0, Math.PI * 2);
            c.fillStyle = "#0b1423";
            c.fill();
            c.stroke();
          }
        }
      };
      let group: Point[] = [];
      for (const p of points) {
        const padding = fine ? hour / 4 : day * 1.1;
        if (p[0] < start - padding || p[0] > end + padding) continue;
        if (group.length && p[0] - group.at(-1)![0] > (fine ? hour / 4 : 1.5 * day)) {
          line(group);
          group = [];
        }
        group.push(p);
      }
      line(group);
    }
    if (!visible.length && (fine || !points.length)) {
      c.fillStyle = "#90a0b5";
      c.fillText(key === "sleep" || key === "hrv" ? "No night samples here" : "No samples here", 12, base - range / 2);
    }
    c.restore();
  }
}
