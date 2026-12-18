import { useLocation } from "preact-iso";
import { useState } from "preact/hooks";
import { Icon } from "./Icon";

const links = [
  ["/", "Timeline"],
  ["/activities", "Activities"],
  ["/trends", "Trends"],
  ["/training", "Training"],
  ["/sleep", "Sleep"],
  ["/heart-rate", "Heart"],
  ["/stress", "Stress"],
] as const;

export function Nav() {
  const { path } = useLocation();
  const [open, setOpen] = useState(false);
  return (
    <header
      class="masthead"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <a href="/" class="brand" onClick={() => setOpen(false)}>
        <img width="37" height="37" src="/favicon.svg" alt="" />
        Time River
      </a>
      <nav aria-label="Main" class={open ? "expanded" : ""}>
        {links.map(([url, name]) => (
          <a href={url} aria-current={path === url ? "page" : undefined} onClick={() => setOpen(false)}>
            {name}
          </a>
        ))}
      </nav>
      <span class="source">
        <i />
        Garmin
      </span>
      <a
        class="compare"
        href="/oura"
        onClick={() => setOpen(false)}
        aria-current={path === "/oura" ? "page" : undefined}
      >
        <Icon name="lock" size={14} />
        Oura
      </a>
      <button class="toggle" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name={open ? "close" : "menu"} />
      </button>
    </header>
  );
}
