import { useLocation } from "preact-iso";
import { useEffect, useRef, useState } from "preact/hooks";

const links = [
  { path: "/", label: "Overview" },
  { path: "/sleep", label: "Sleep" },
  { path: "/heart-rate", label: "Heart" },
  { path: "/stress", label: "Stress" },
  { path: "/activities", label: "Activities" },
  { path: "/training", label: "Training" },
  { path: "/trends", label: "Trends" },
];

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
            {link.label}
          </a>
        ))}
      </nav>
      <button class="jump" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
        Jump to <kbd>⌘ K</kbd>
      </button>
      <dialog ref={dialog} onClose={() => setQuery("")} aria-label="Jump to">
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
