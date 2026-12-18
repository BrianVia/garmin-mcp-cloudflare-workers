import { useLocation } from "preact-iso";
import { useEffect, useState } from "preact/hooks";
import { Icon } from "./Icon";

const links = [
  ["/", "Cockpit"], ["/sleep", "Sleep"], ["/heart-rate", "Heart"], ["/stress", "Stress"],
  ["/training", "Training"], ["/activities", "Activities"], ["/trends", "Trends"], ["/oura", "Oura"],
] as const;

export function Nav() {
  const { path } = useLocation();
  const [open, setOpen] = useState(false);
  const [amber, setAmber] = useState(() => localStorage.getItem("phosphor") === "amber");
  useEffect(() => {
    document.documentElement.classList.toggle("amber", amber);
    localStorage.setItem("phosphor", amber ? "amber" : "green");
  }, [amber]);
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [path]);
  return (
    <header class="masthead" onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      <a href="/" class="brand" aria-label="Vector cockpit">
        <img src="/favicon.svg" width="41" height="36" alt="" />Vector
      </a>
      <button class="menu" aria-expanded={open} aria-controls="systems" aria-label="Systems menu" onClick={() => setOpen(!open)}>
        <Icon name="menu" size={22} />
      </button>
      <nav id="systems" class={open ? "open" : ""}>
        {links.map(([url, label]) => (
          <a key={url} href={url} aria-current={path === url ? "page" : undefined} onClick={() => setOpen(false)}>
            {url === "/" && <Icon name="target" size={16} />}{label}
            {url === "/oura" && <Icon name="lock" size={13} />}
          </a>
        ))}
      </nav>
      <button class="phosphor" aria-label="Amber phosphor" aria-pressed={amber} title="Switch phosphor color" onClick={() => setAmber(!amber)}>
        <i />{amber ? "Amber" : "Green"}<Icon name="next" size={13} />
      </button>
    </header>
  );
}
