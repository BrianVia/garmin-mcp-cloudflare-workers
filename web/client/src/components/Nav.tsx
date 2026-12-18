import { useLocation } from "preact-iso";
import { useEffect, useState } from "preact/hooks";
import { Icon } from "./Icon";

const links = [
  ["/", "Overview", "overview"], ["/sleep", "Sleep", "sleep"], ["/heart-rate", "Heart", "heart"],
  ["/stress", "Stress", "stress"], ["/training", "Training", "training"],
  ["/activities", "Activities", "activity"], ["/trends", "Trends", "trends"],
] as const;

export function Nav() {
  const { path } = useLocation();
  const [dark, setDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const follow = () => setDark(media.matches);
    const pause = () => document.body.classList.toggle("paused", document.hidden);
    media.addEventListener("change", follow);
    document.addEventListener("visibilitychange", pause);
    pause();
    return () => {
      media.removeEventListener("change", follow);
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => window.scrollTo(0, 0), [path]);

  return <>
    <header>
      <a class="brand" href="/"><img src="/favicon.svg" width="36" alt="" />Garmin<span> Health</span></a>
      <button class="glass round" aria-label={dark ? "Use light mode" : "Use dark mode"} onClick={() => setDark(!dark)}>
        <Icon name={dark ? "sun" : "sleep"} />
      </button>
    </header>
    <nav class="dock glass" aria-label="Health views">
      {links.map(([url, label, icon]) =>
        <a key={url} href={url} aria-label={label} aria-current={path === url ? "page" : undefined}>
          <Icon name={icon} /><span>{label}</span>
        </a>
      )}
    </nav>
  </>;
}
