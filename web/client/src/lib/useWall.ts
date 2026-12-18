import { useEffect, useRef } from "preact/hooks";

export function useWall(move: (steps: number) => boolean, zoom: (steps: number, target?: Element) => void) {
  const wall = useRef<HTMLDivElement>(null);
  const actions = useRef({ move, zoom });
  actions.current = { move, zoom };

  useEffect(() => {
    const el = wall.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const fingers = new Map<number, PointerEvent>();
    let origin = 0,
      start = 0,
      lastTime = 0,
      velocity = 0,
      pinch = 0;
    let dragged = false,
      wheelX = 0,
      wheelY = 0,
      fired = false,
      resetWheel = 0,
      inertia = 0;

    function slide(steps: number) {
      clearTimeout(inertia);
      const more = actions.current.move(Math.sign(steps));
      if (more && Math.abs(steps) > 1 && !reduced.matches) {
        inertia = window.setTimeout(() => slide(steps - Math.sign(steps)), 155);
      }
    }
    function stop() {
      fingers.clear();
      clearTimeout(inertia);
      el.classList.remove("dragging");
      el.style.removeProperty("--drag");
    }
    function visibility() {
      stop();
      el.classList.toggle("paused", document.hidden);
    }
    function distance() {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a!.clientX - b!.clientX, a!.clientY - b!.clientY);
    }
    function down(e: PointerEvent) {
      clearTimeout(inertia);
      if (e.button || fingers.size >= 2) return;
      dragged = false;
      if ((e.target as Element).closest("select, input, .ruler, .answer, .coach, dialog")) return;
      fingers.set(e.pointerId, e);
      if (fingers.size === 2) {
        pinch = distance();
        dragged = true;
        return;
      }
      velocity = pinch = 0;
      origin = start = e.clientX;
      lastTime = e.timeStamp;
    }
    function drag(e: PointerEvent) {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, e);
      if (pinch) {
        if (fingers.size === 2 && pinch > 0 && Math.abs(distance() - pinch) > 32) {
          actions.current.zoom(distance() > pinch ? 1 : -1, e.target as Element);
          pinch = -1;
        }
        return;
      }
      const dx = e.clientX - origin;
      if (!dragged && Math.abs(dx) < 7) return;
      dragged = true;
      el.setPointerCapture(e.pointerId);
      velocity = (e.clientX - start) / Math.max(8, e.timeStamp - lastTime);
      start = e.clientX;
      lastTime = e.timeStamp;
      if (!reduced.matches) {
        el.classList.add("dragging");
        el.style.setProperty("--drag", Math.max(-300, Math.min(300, dx * 0.8)) + "px");
      }
    }
    function up(e: PointerEvent) {
      if (!fingers.delete(e.pointerId) || fingers.size) return;
      stop();
      if (!dragged || pinch || e.type === "pointercancel") return;
      const dx = e.clientX - origin;
      const speed = e.timeStamp - lastTime > 80 ? 0 : velocity;
      if (Math.abs(dx) > 42 || Math.abs(speed) > 0.5) {
        slide(-Math.sign(dx) * Math.min(4, 1 + Math.floor(Math.abs(speed) / 1.5)));
      }
    }
    function click(e: MouseEvent) {
      if (!dragged || !e.detail) return;
      e.preventDefault();
      e.stopPropagation();
      dragged = false;
    }
    function wheel(e: WheelEvent) {
      if (
        (e.target as Element).closest(".answer, .coach, dialog") ||
        (!e.ctrlKey && Math.abs(e.deltaY) > Math.abs(e.deltaX))
      )
        return;
      e.preventDefault();
      clearTimeout(resetWheel);
      resetWheel = window.setTimeout(() => {
        wheelX = wheelY = 0;
        fired = false;
      }, 145);
      if (fired) return;
      const unit = e.deltaMode ? 35 : 1;
      wheelX += e.deltaX * unit;
      wheelY += e.deltaY * unit;
      if (Math.abs(wheelX) > Math.abs(wheelY) && Math.abs(wheelX) > 38) {
        slide(Math.sign(wheelX));
      } else if (Math.abs(wheelY) > (e.ctrlKey ? 9 : 35)) {
        actions.current.zoom(-Math.sign(wheelY), e.target as Element);
      } else return;
      fired = true;
    }
    function key(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || document.querySelector("dialog[open]")) return;
      const target = e.target as HTMLElement;
      if (target.closest("input,select,textarea")) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") slide(e.key === "ArrowRight" ? 1 : -1);
      else if (e.key === "Escape") actions.current.zoom(-1);
      else if (e.key === "Enter" && !target.closest("button,a,[role=button]")) actions.current.zoom(1);
      else return;
      e.preventDefault();
    }
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", drag);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      stop();
      clearTimeout(resetWheel);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", drag);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  return wall;
}
