import { useLayoutEffect, useRef } from "preact/hooks";

export function Count({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!.firstChild!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches || !Number.isInteger(value)) return;
    const start = performance.now();
    let frame: number;
    function update(now: number) {
      const t = reduced.matches ? 1 : Math.max(0, Math.min(1, (now - start) / 480));
      node.nodeValue = String(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(update);
    }
    update(start);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={ref}>{value}</span>;
}
