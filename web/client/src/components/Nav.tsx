import { useLocation } from "preact-iso";
import { useState } from "preact/hooks";
import { Icon } from "./Icon";

const links = [
  ["/", "Portrait"], ["/sleep", "Sleep"], ["/heart-rate", "Heart"], ["/stress", "Stress"],
  ["/training", "Training"], ["/activities", "Activities"], ["/trends", "Trends"],
];

export function Nav() {
  const { path } = useLocation();
  const [open, setOpen] = useState(false);
  return (
    <header class="masthead" onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      <a href="/" class="brand" onClick={() => setOpen(false)}>
        <img src="/favicon.svg" width="36" height="36" alt="" />Bloom
      </a>
      <nav aria-label="Health" class={open ? "links open" : "links"}>
        {links.map(([url, label]) =>
          <a key={url} href={url} onClick={() => setOpen(false)} aria-current={path === url ? "page" : undefined}>{label}</a>
        )}
      </nav>
      <a href="/oura" class="oura-link" aria-current={path === "/oura" ? "page" : undefined} onClick={() => setOpen(false)}>
        <span class="ring" />Oura <Icon name="lock" size={14} />
      </a>
      <button class="mobile-menu" aria-expanded={open} aria-label="Navigation" onClick={() => setOpen(!open)}>
        <Icon name={open ? "close" : "menu"} size={22} />
      </button>
    </header>
  );
}
