import { useLocation } from "preact-iso";
import { useState } from "preact/hooks";

const links = [
  ["/", "Overview"], ["/sleep", "Sleep"], ["/heart-rate", "Heart"],
  ["/stress", "Stress"], ["/activities", "Activities"], ["/training", "Training"], ["/trends", "Trends"],
] as const;

export function Nav() {
  const { path, query } = useLocation();
  const [open, setOpen] = useState(false);
  return (
    <header class="bar" onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      <a href="/" class="wordmark" onClick={() => setOpen(false)}>
        <img width="39" height="39" src="/favicon.svg" alt=""/>Orbital
      </a>
      <nav class={open ? "menu open" : "menu"} aria-label="Health">
        {links.map(([href, label]) => (
          <a key={href} href={href} aria-current={path === href ? "page" : undefined}
            onClick={() => setOpen(false)}>{label}</a>
        ))}
      </nav>
      <a class="oura-link" aria-current={path === "/oura" ? "page" : undefined}
        href={"/oura" + (query.date ? "?date=" + encodeURIComponent(query.date) : "")} onClick={() => setOpen(false)}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7">
          <rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>
        </svg>Oura
      </a>
      <button class="burger" aria-label="Navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" stroke-width="1.6">
          <path d={open ? "M4 4L18 18M4 18L18 4" : "M1 7H21M1 15H21"}/>
        </svg>
      </button>
    </header>
  );
}
