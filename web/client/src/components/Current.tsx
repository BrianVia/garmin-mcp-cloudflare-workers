import { useEffect, useRef } from "preact/hooks";

// Draw once per size. The fine threads stay still while the timeline moves.
export function Current() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const observer = new ResizeObserver(() => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      canvas.width = w * 2;
      canvas.height = h * 2;
      const c = canvas.getContext("2d")!;
      c.scale(2, 2);
      const ink = c.createLinearGradient(0, 0, w, 0);
      ["#50c8ff", "#58f9ee", "#60cbff", "#6595ff", "#ac86ff", "#70dfff"].forEach((v, i) => ink.addColorStop(i / 5, v));
      c.strokeStyle = c.fillStyle = ink;
      c.globalCompositeOperation = "lighter";
      for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i < 76; i++) {
          const t = i / 75;
          c.beginPath();
          c.lineWidth = i % 13 === 0 ? 0.95 : 0.55;
          c.globalAlpha = 0.16 + 0.36 * Math.pow(1 - t, 3);
          for (let j = 0; j <= 400; j++) {
            const x = j / 400;
            const y =
              0.54 +
              (0.12 + t * 0.13) * Math.sin(x * 15 - t * 2 + layer * 1.3) +
              0.14 * Math.sin(x * 8 + t * 2 + layer * 0.52) +
              0.07 * Math.cos(24 * x + t * 4 + layer * 0.85);
            c.lineTo(x * w, y * h);
            if ((j * 91 + 151 * i + layer * 827) % 137 === 0) {
              const size = i % 9 === 0 ? 2 : 1;
              c.fillRect(x * w, y * h + 29 * Math.sin(j * i * 17), size, size);
            }
          }
          c.stroke();
        }
      }
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return <canvas ref={ref} class="current" aria-hidden="true" />;
}
