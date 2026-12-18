import { useLocation } from "preact-iso";
import { useEffect, useState } from "preact/hooks";
import { Icon } from "./Icon";
import { TIMEZONE } from "../../../src/brief";

const links = [
  ["/", "Monitor"], ["/sleep", "Sleep"], ["/heart-rate", "Heart"],
  ["/stress", "Stress"], ["/training", "Training"], ["/activities", "Activities"],
  ["/trends", "Trends"], ["/oura", "Oura"],
];

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) setNow(new Date()); }, 1000);
    return () => clearInterval(id);
  }, []);
  return <time>{now.toLocaleTimeString("en-GB", { timeZone: TIMEZONE })} <span>ET</span></time>;
}

export function Nav() {
  const { path } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [path]);
  return (
    <header class="masthead" onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      <a class="brand" href="/" aria-label="Orbit home"><img width="40" height="40" src="/favicon.svg" alt="" />ORBIT</a>
      <nav class={open ? "open" : ""} id="navigation">
        {links.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)}
          aria-current={path === href ? "page" : undefined}>
          {label}{href === "/oura" && <Icon name="lock" size={13} />}</a>)}
      </nav>
      <Clock />
      <button class="menu" aria-label="Navigation" aria-controls="navigation" aria-expanded={open}
        onClick={() => setOpen(!open)}><Icon name="menu" /></button>
    </header>
  );
}
