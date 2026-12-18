import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { paint, traits, type Day } from "../lib/bloom";
import { Icon } from "./Icon";

export function Mini({ day }: { day: Day }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => paint(ref.current!.getContext("2d")!, traits(day), true), [day]);
  return <canvas ref={ref} width={132} height={132} />;
}

function download(day: Day) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1800;
  const ctx = canvas.getContext("2d")!;
  paint(ctx, traits(day));
  ctx.resetTransform();
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#0b0a13";
  ctx.fillRect(0, 0, 1800, 1800);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#f0e8ff";
  ctx.font = "48px Georgia";
  ctx.fillText("Bloom", 72, 1720);
  ctx.font = "30px monospace";
  ctx.textAlign = "right";
  ctx.fillText(day.date, 1728, 1720);
  const link = document.createElement("a");
  link.download = "bloom-" + day.date + ".png";
  link.href = canvas.toDataURL();
  link.click();
}

export function Bloom({ day, onInspect, explain, onSwipe }: {
  day: Day; onInspect: (part: number) => void; explain: () => void; onSwipe: (delta: number) => void;
}) {
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const [hover, setHover] = useState<number>();
  const stage = useRef<HTMLDivElement>(null);
  const profile = traits(day);
  const swipe = useRef({ x: 0, moved: false });

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useLayoutEffect(() => {
    const container = stage.current!;
    const flower = document.createElement("div");
    flower.className = "flower";
    const size = window.innerWidth < 600 ? 720 : 1024;
    const previous = container.lastElementChild;
    previous?.classList.add("fold");
    const layers = Array.from({ length: 3 }, () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      flower.appendChild(canvas);
      return canvas;
    });
    const show = () => {
      container.querySelector(".shed")?.remove();
      previous?.classList.add("shed");
      container.appendChild(flower);
      if (previous) setTimeout(() => previous.remove(), 180);
    };
    if (typeof HTMLCanvasElement.prototype.transferControlToOffscreen !== "function") {
      layers.forEach((canvas, i) => paint(canvas.getContext("2d")!, profile, false, i));
      show();
      return;
    }
    const worker = new Worker(new URL("../lib/bloom.worker.ts", import.meta.url), { type: "module" });
    const canvases = layers.map(canvas => canvas.transferControlToOffscreen());
    worker.onmessage = show;
    worker.postMessage({ layers: canvases, profile }, canvases);
    return () => worker.terminate();
  }, [day]);

  const labels = ["Body battery", "Sleep", "Overnight HRV", "Resting heart rate", "Stress", "Training load"];
  function part(event: PointerEvent | MouseEvent) {
    const box = stage.current!.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - .5;
    const y = (event.clientY - box.top) / box.height - .5;
    return Math.hypot(x, y) < .105 ? 3 : [4, 2, 0, 5, 1][Math.floor((Math.atan2(y, x) / (2 * Math.PI) + .5) * 5)] ?? 4;
  }
  return (
    <div class="specimen">
      <div class={'organism' + (paused || hidden ? " paused" : "")}
        style={{ "--beat": day.resting ? 60 / day.resting + "s" : "0s", "--drift": 11 - profile.fluid * 5 + profile.calm * 2 + "s" }}
        ref={stage} aria-hidden="true"
        onPointerDown={e => { swipe.current = { x: e.clientX, moved: false }; }}
        onPointerMove={e => {
          if (e.pointerType !== "touch") return setHover(part(e));
          const delta = swipe.current.x - e.clientX;
          if (Math.abs(delta) < 44) return;
          swipe.current = { x: e.clientX, moved: true };
          onSwipe(Math.sign(delta));
        }}
        onPointerLeave={() => setHover(undefined)}
        onClick={e => { if (!swipe.current.moved) onInspect(part(e)); }} />
      <div class="art-tools">
        <button class="motion" onClick={() => setPaused(!paused)} aria-label={paused ? "Play portrait" : "Pause portrait"}>
          <Icon name={paused ? "play" : "pause"} />
        </button>
        <button onClick={explain}><Icon name="info" size={16} />{hover == null ? "How to read" : labels[hover]}</button>
        <button onClick={() => download(day)} aria-label="Save portrait as PNG" title="Save portrait as PNG"><Icon name="save" /></button>
      </div>
    </div>
  );
}
