import { useLocation } from "preact-iso";
import { useEffect, useRef, useState } from "preact/hooks";
import { Glyph } from "./Glyph";

const links = [
  { path: "/", label: "Overview", icon: "overview" },
  { path: "/sleep", label: "Sleep", icon: "sleep" },
  { path: "/heart-rate", label: "Heart", icon: "heart" },
  { path: "/stress", label: "Stress", icon: "stress" },
  { path: "/activities", label: "Activities", icon: "activities" },
  { path: "/training", label: "Training", icon: "training" },
  { path: "/trends", label: "Trends", icon: "trends" },
] as const;

const destinations = [
  ...links,
  { path: "/trends?metric=hrv", label: "Overnight HRV" },
  { path: "/trends?metric=steps", label: "Steps" },
  { path: "/stress", label: "Body Battery" },
  { path: "/docs/", label: "API documentation" },
];

export function Nav() {
  const { path } = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [paused, setPaused] = useState(false);
  const [query, setQuery] = useState("");
  const matches = destinations.filter((link) => link.label.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    function jump(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        dialog.current?.showModal();
      }
    }
    window.addEventListener("keydown", jump);
    return () => window.removeEventListener("keydown", jump);
  }, []);

  return (
    <header class="masthead">
      <a href="/" class="brand" aria-label="Vital Signals home">
        <img src="/favicon.svg" width="36" height="36" alt="" />
        <span>Vital<span>Signals</span></span>
      </a>
      <nav class="links" aria-label="Dashboard">
        {links.map((link) => (
          <a key={link.path} href={link.path} aria-current={path === link.path ? "page" : undefined}>
            <Glyph name={link.icon} />{link.label}
          </a>
        ))}
      </nav>
      <div class="controls">
        <button class="motion" aria-label="Pause animation" aria-pressed={paused}
          title={paused ? "Resume animation" : "Pause animation"} onClick={() => setPaused(!paused)}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d={paused ? "M3 1 15 8 3 15Z" : "M3 2h3v12H3zM10 2h3v12h-3z"} />
          </svg>
        </button>
        <button class="jump" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
          Jump to <kbd>⌘ K</kbd>
        </button>
      </div>
      <dialog ref={dialog} onClose={() => setQuery("")} aria-label="Jump to">
        <div class="eyebrow">Command console</div>
        <div class="row-between">
          <input type="search" autoFocus placeholder="Find a page or metric" aria-label="Find a page or metric"
            value={query} onInput={(e) => setQuery(e.currentTarget.value)}
            onKeyDown={(e) => { if (e.key === "Enter") dialog.current?.querySelector("a")?.click(); }} />
          <button onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {matches.map((link) => (
          <a key={link.label} href={link.path} target={link.path === "/docs/" ? "_top" : undefined}
            onClick={() => dialog.current?.close()}>{link.label} <span>↗</span></a>
        ))}
        {!matches.length && <p>No matching pages</p>}
      </dialog>
    </header>
  );
}
