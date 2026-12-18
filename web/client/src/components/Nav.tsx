import { useLocation } from "preact-iso";
import { useState } from "preact/hooks";
import { Icon } from "../wall/Icon";

const links = [
  ["/", "Overview"], ["/sleep", "Sleep"], ["/heart-rate", "Heart"],
  ["/stress", "Stress"], ["/activities", "Activities"], ["/training", "Training"], ["/trends", "Trends"],
] as const;

export function Nav() {
  const { path } = useLocation();
  const [open, setOpen] = useState(false);
  return <header class="masthead" onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
    <a href="/" class="brand" onClick={() => setOpen(false)}>
      <img src="/favicon.svg" alt="" width="34" height="34" />STRATA
      <span>Garmin</span>
    </a>
    <nav class={'links' + (open ? ' open' : '')} aria-label="Health">
      {links.map(([href, label]) => <a key={href} href={href} aria-current={path === href ? "page" : undefined}
        onClick={() => setOpen(false)}>{label}</a>)}
    </nav>
    <a class="ouraLink" href="/oura" onClick={e => {
      setOpen(false);
      const day = new URLSearchParams(location.search).get("date");
      if (day) e.currentTarget.href = "/oura?date=" + encodeURIComponent(day);
    }}><Icon name="lock" size={15} />Oura</a>
    <button class="menu" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Icon name={open ? "close" : "menu"} size={22}/>
    </button>
  </header>;
}
