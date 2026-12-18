import { useEffect } from "preact/hooks";

export function Space() {
  useEffect(() => {
    const motion = matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
    let active: HTMLElement | null = null;
    function reset() {
      active?.style.removeProperty("transform");
      active = null;
    }
    function tilt(event: PointerEvent) {
      if (!motion.matches || !(event.target instanceof Element)) return;
      const card = event.target.closest<HTMLElement>(".card-link, a.panel");
      if (card !== active) reset();
      if (!card) return;
      active = card;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      card.style.transform = `perspective(900px) translateY(-4px) rotateX(${-y * 6}deg) rotateY(${x * 6}deg)`;
    }
    function visibility() {
      document.documentElement.classList.toggle("paused", document.hidden);
    }
    visibility();
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("pointermove", tilt);
    document.addEventListener("pointerleave", reset);
    motion.addEventListener("change", reset);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("pointermove", tilt);
      document.removeEventListener("pointerleave", reset);
      motion.removeEventListener("change", reset);
    };
  }, []);

  return (
    <div class="space" aria-hidden="true">
      <div class="stars" />
      <div class="plane" />
    </div>
  );
}
