import type { Metric } from "./signals";

// Orbit radius, inclination, rotation in the sky, initial phase, sphere radius.
const paths = [
  [.86, .56, .13, 3.95, .084],
  [.68, .67, -.32, 5.58, .064],
  [.81, .40, -.18, .60, .069],
  [.96, .47, .10, 1.26, .061],
  [1.01, .43, -.22, 2.69, .079],
] as const;
const tau = Math.PI * 2;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function createScene(root: HTMLElement, planets: Metric[]) {
  const canvas = root.querySelector("canvas")!;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const labels = root.querySelectorAll<HTMLButtonElement>(".satellite");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 800px)");
  let width = 0, height = 0, scale = 0;
  let frame = 0, last = 0, elapsed = 0;
  let yaw = 0, pitch = 0, flight = 0, selected = -1, target = -1;
  let paused = false, dragging = false, hovering = false;
  const sprites = ["sun", "sleep", "hrv", "heart", "stress", "load"].map(name => {
    const img = new Image();
    img.onload = request;
    img.src = "/space/" + name + ".webp";
    return img;
  });

  function request() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function resize() {
    width = root.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(2, devicePixelRatio);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(width * (narrow.matches ? .425 : .405), height * .59);
    request();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  reduced.addEventListener("change", request);
  document.addEventListener("visibilitychange", request);

  function draw(now: number) {
    frame = 0;
    if (document.hidden || !width) return;
    const dt = Math.min(50, now - last) / 1000;
    last = now;
    const moving = !paused && !reduced.matches && !dragging && !hovering && target < 0;
    if (moving) elapsed += dt;
    const end = target < 0 ? 0 : 1;
    flight = reduced.matches ? end : clamp(flight + (end ? 1 : -1) * dt * 1.2, 0, 1);
    const t = flight * flight * (3 - 2 * flight);
    const mobile = narrow.matches;
    const c = ctx!;
    c.clearRect(0, 0, width, height);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const orbits = paths.map(([radius, tilt, roll, phase, size], i) => {
      const metric = planets[i]!;
      const diff = metric.deviation;
      const radiusNow = radius * (1 + .09 * diff);
      const angle = phase + elapsed * .013 * (1 + .48 * diff) / radius;
      const ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
      // Rotate a circular orbit into its own plane, then rotate the camera and project.
      function project(a: number, r = radiusNow) {
        const u = r * Math.cos(a), v = r * Math.sin(a);
        const x = u * cr - v * st * sr, y = u * sr + v * st * cr, z = v * ct;
        const depth = z * cy - x * sy;
        const distance = depth * cp - y * sp;
        const k = scale * 5 / (5 - distance);
        return { x: k * (x * cy + z * sy), y: k * (y * cp + depth * sp), z: distance, k };
      }
      const p = project(angle);
      return { ...p, project, angle, metric, i, r: size * p.k * (1 + diff * .26) };
    });
    // Keep the whole system in frame when viewed from above.
    const extent = Math.max(...orbits.map(p => Math.abs(p.y) + p.r));
    const fit = Math.min(1, height * .45 / extent);
    const focus = orbits[selected];
    const zoom = focus ? fit + t * (Math.min(scale * (mobile ? .40 : .49), height * (mobile ? .17 : .32)) / focus.r - fit) : fit;
    // Interpolate the projected destination, keeping the subject in frame throughout the zoom.
    const destinationX = width * (mobile ? .5 : .73);
    const destinationY = height * (mobile ? .2 : .48);
    const dx = (1 - t) * (width * .5 + (focus?.x ?? 0) * fit - destinationX);
    const dy = (1 - t) * (height * .48 + (focus?.y ?? 0) * fit - destinationY);
    const ox = destinationX + dx - (focus?.x ?? 0) * zoom;
    const oy = destinationY + dy - (focus?.y ?? 0) * zoom;
    if (target >= 0) {
      const panel = root.querySelector<HTMLElement>(".inspector");
      if (panel) panel.style.translate = `${dx * .42}px ${dy * .42}px`;
    }
    c.save();
    c.translate(ox, oy);
    c.scale(zoom, zoom);
    function glow(x: number, y: number, radius: number, color: string, power: number) {
      const gradient = c.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, color);
      gradient.addColorStop(.38, color + "66");
      gradient.addColorStop(1, color + "00");
      c.save();
      c.globalCompositeOperation = "lighter";
      c.globalAlpha *= power;
      c.fillStyle = gradient;
      c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      c.restore();
    }

    // Split each path at the sky plane so that near arcs cross in front of the sun.
    function arcs(front: boolean) {
      for (const { project, metric, angle, i } of orbits) {
        const color = metric.color;
        c.globalAlpha = (front ? .62 : .34) * (1 - t * .82);
        c.strokeStyle = color;
        c.lineWidth = 1 / zoom;
        c.beginPath();
        for (let j = 0; j <= 160; j++) {
          const p = project(j * tau / 160);
          if ((p.z > 0) === front) c.lineTo(p.x, p.y);
          else c.moveTo(p.x, p.y);
        }
        c.stroke();
        const history = metric.history;
        for (let j = 1; j <= 7; j++) {
          const value = history[history.length - 1 - j]!.value;
          if (value == null) continue;
          const ratio = metric.mean ? clamp(value / metric.mean - 1, -.5, .5) : 0;
          const a = angle - .146 * j;
          const r = paths[i]![0] * (1 + .18 * ratio);
          const p = project(a, r);
          if ((p.z > 0) !== front) continue;
          c.globalAlpha = (.98 - j * .11) * (1 - t);
          c.fillStyle = color;
          c.beginPath();
          glow(p.x, p.y, 8, color, .5);
          c.arc(p.x, p.y, 2.6 - j * .16, 0, tau);
          c.fill();
          c.beginPath();
          c.moveTo(p.x, p.y);
          for (let k = 1; k <= 14; k++) {
            const q = project(a - .024 * k, r);
            c.lineTo(q.x, q.y);
          }
          c.globalAlpha *= .85;
          c.stroke();
        }
      }
      c.globalAlpha = 1;
    }

    function sphere(x: number, y: number, r: number, i: number, color: string, diff: number) {
      if (r * zoom > width * 2 && i !== selected) return;
      const sun = i < 0;
      c.save();
      c.translate(x, y);
      if (i !== selected) c.globalAlpha = 1 - t;
      if (sun) {
        glow(0, 0, 4.4 * r, "#ff7028", .38);
        glow(0, 0, 2 * r, "#ff8824", .85);
        c.save();
        c.scale(1, .033);
        glow(0, 0, 6 * r, "#ff9f4f", .48);
        c.restore();
      } else {
        glow(0, 0, (2.65 - t) * r, color, .44 + diff * .21);
        c.rotate(Math.atan2(y, x) - .34);
      }
      function rings(start: number) {
        c.save();
        c.rotate(.28);
        for (const [radius, width, alpha] of [[1.32, .13, .35], [1.48, .045, .74], [1.58, .03, .46]] as const) {
          c.strokeStyle = color;
          c.lineWidth = r * width;
          c.globalAlpha = alpha * (i === selected ? 1 : 1 - t);
          c.beginPath();
          c.ellipse(0, 0, radius*r, radius*r*.25, 0, start, start+Math.PI);
          c.stroke();
        }
        c.restore();
      }
      if (i === 4) rings(0);
      const img = sprites[i + 1]!;
      const size = sun ? r * 2 : r;
      if (img.naturalWidth) c.drawImage(img, -size, -size, size * 2, size * 2);
      else {
        c.fillStyle = color;
        c.beginPath();
        c.arc(0, 0, r, 0, tau);
        c.fill();
      }
      if (i === 4) rings(Math.PI);
      if (!sun) {
        c.globalCompositeOperation = "source-over";
        c.globalAlpha *= .18 * Math.abs(diff);
        c.fillStyle = diff > 0 ? "#fff7c2" : "#20236a";
        c.beginPath();
        c.arc(0, 0, r, 0, tau);
        c.fill();
      }
      c.restore();
    }
    arcs(false);
    const sorted = [...orbits, { x: 0, y: 0, z: 0, r: scale * .19, i: -1, metric: {color: "#ffd47f", deviation: 0} }]
      .sort((a, b) => a.z - b.z);
    for (const p of sorted) {
      sphere(p.x, p.y, p.r, p.i, p.metric.color, p.metric.deviation);
      if (p.i === -1) arcs(true);
    }
    c.restore();

    root.classList.toggle("flying", flight > 0 && flight < 1);
    if (!t) {
      const w = mobile ? 92 : 124, h = mobile ? 49 : 62;
      const placed: { x: number; y: number }[] = [];
      for (const { i, x, y, r, metric } of orbits) {
        const px = x * fit + ox, py = y * fit + oy;
        const el = labels[i]!;
        const dir = x > 0 ? 1 : -1;
        const side = y > 0 ? 1 : -1;
        const offset = r + (mobile ? 12 : 30);
        const lx = clamp(px + dir * (mobile ? 19 : i === 2 ? 100 : 44) - w / 2, 4, width - w - 4);
        const ly = clamp(py + side * offset - (side < 0 ? h : 0), 3, height - h - 4);
        let top = ly;
        for (let step = 0; step < 12; step++) {
          const candidate = ly + (step % 2 ? -1 : 1) * Math.ceil(step / 2) * (h + 4);
          if (candidate < 0 || candidate + h > height) continue;
          if (!mobile && lx + w > width - 230 && candidate + h > height - 68) continue;
          if (Math.hypot(lx+w/2-ox, candidate+h/2-oy) < scale*.19*fit + h*.76) continue;
          if (placed.some(p => Math.abs(p.x - lx) < w && Math.abs(p.y - candidate) < h)) continue;
          if (orbits.some(p => Math.abs(p.x * fit + ox - lx - w/2) < w*.43 + p.r &&
              Math.abs(p.y * fit + oy - candidate - h/2) < h/2 + p.r)) continue;
          top = candidate;
          break;
        }
        placed.push({ x: lx, y: top });
        el.style.transform = `translate3d(${Math.round(lx)}px,${Math.round(top)}px,0)`;
        const hit = el.firstElementChild as HTMLElement;
        hit.style.transform = `translate3d(${px - lx}px,${py - top}px,0)`;
        const tx = lx + w / 2, ty = top > py ? top : top + h;
        const a = Math.atan2(ty - py, tx - px);
        c.strokeStyle = metric.color + "aa";
        c.lineWidth = .9;
        c.beginPath();
        c.moveTo(px + Math.cos(a) * (r + 4), py + Math.sin(a) * (r + 4));
        c.lineTo(tx, ty);
        c.stroke();
      }
    }
    if (moving || flight !== end) request();
  }
  return {
    focus(index: number) {
      hovering = false;
      target = index;
      if (index !== -1) selected = index;
      request();
    },
    rotate(x: number, y: number) {
      yaw += x * .006;
      pitch = clamp(pitch + y * .005, -.85, .85);
      request();
    },
    reset() { yaw = pitch = elapsed = 0; request(); },
    drag(value: boolean) { dragging = value; request(); },
    hover(value: boolean) { hovering = value; request(); },
    pause(value: boolean) { paused = value; request(); },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", request);
      document.removeEventListener("visibilitychange", request);
      sprites.forEach(img => img.onload = null);
    },
  };
}
