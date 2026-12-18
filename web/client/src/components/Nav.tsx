import { useLocation } from "preact-iso";
import { useEffect, useRef, useState } from "preact/hooks";
import { commandUrl, dated, offset, suggestions, today, validDay, views } from "../lib/commands";
import { useWindow } from "../lib/useQueryState";
import { formatDateFull } from "../lib/format";

export function Nav() {
  const { path, query, route } = useLocation();
  const { end } = useWindow();
  const [open, setOpen] = useState(false);
  function change(day: string) {
    if (!validDay(day)) return;
    const params = new URLSearchParams(query);
    params.set("end", day);
    if (params.has("date")) params.set("date", day);
    route(path + "?" + params);
  }
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [path, end]);
  return (
    <>
      <header class="top">
        <a class="brand" href="/">
          <img src="/favicon.svg" alt="" />
          CYBERDECK
        </a>
        <span class="subbrand">/ &nbsp; GARMIN HEALTH</span>
        <span class="spacer" />
        <button class="today" disabled={end === today()} onClick={() => change(today())}>
          {end === today() ? "● TODAY" : "↺ TODAY"}
        </button>
        <div class="calendar">
          <button aria-label="Previous day" onClick={() => change(offset(end, -1))}>
            ‹
          </button>
          <label>
            {formatDateFull(end).replace(",", "")} {end.slice(0, 4)}
            <input
              aria-label="Select date"
              type="date"
              value={end}
              max={today()}
              onChange={(e) => change(e.currentTarget.value)}
            />
          </label>
          <button aria-label="Next day" disabled={end === today()} onClick={() => change(offset(end, 1))}>
            ›
          </button>
        </div>
        <button class="menu" aria-label="Navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "×" : "☰"}
        </button>
      </header>
      <nav class={open ? "open" : ""}>
        {views.map(([url, label], i) => (
          <a href={dated(url, end)} aria-current={url === path ? "page" : undefined} onClick={() => setOpen(false)}>
            <small>{i + 1}</small>
            {label}
            {url === "/oura" && (
              <svg width="13" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M5 7V5a3 3 0 0 1 6 0v2M3 7h10v7H3z" />
              </svg>
            )}
          </a>
        ))}
        <div class="hatch" />
        <a href="/docs/" target="_blank" rel="noopener">
          API ↗
        </a>
      </nav>
    </>
  );
}

export function Shell() {
  const { route, path } = useLocation();
  const { end } = useWindow();
  const input = useRef<HTMLInputElement>(null);
  const [line, setLine] = useState("");
  const [show, setShow] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const history = useRef<string[]>([]);
  const index = useRef(0);
  const options = suggestions(end);
  const matches = options.filter((s) => s.startsWith(line.toLowerCase()));
  if (!matches.length && commandUrl(line, end)) matches.push(line);
  function close() {
    setShow(false);
    setLine("");
    setInvalid(false);
    index.current = history.current.length;
    input.current?.blur();
  }
  function run(cmd: string) {
    if (cmd.trim() === "help" || !cmd.trim()) {
      setLine("");
      setShow(true);
      return;
    }
    const url = commandUrl(cmd, end);
    if (!url) {
      setInvalid(true);
      setShow(true);
      return;
    }
    history.current.push(cmd);
    close();
    route(url);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        close();
        return;
      }
      if (e.target instanceof HTMLElement && e.target.closest("input,select,textarea,[contenteditable]")) return;
      const view = views[Number(e.key) - 1];
      if (view) {
        close();
        route(dated(view[0], end));
      }
      if (e.key === "/" || e.key === "?") {
        e.preventDefault();
        input.current?.focus();
        setShow(e.key === "?");
      }
      if (path === "/" && e.key === "Enter" && document.activeElement?.matches(".pane")) {
        document.activeElement.querySelector<HTMLElement>(".pane-title")?.click();
      }
      if (path === "/" && ["j", "k"].includes(e.key)) {
        const panes = [...document.querySelectorAll<HTMLElement>(".pane")];
        const i = panes.findIndex((p) => p.contains(document.activeElement));
        const next = e.key === "j" ? i + 1 : Math.max(0, i) - 1;
        panes[(next + panes.length) % panes.length]?.focus();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [path, end]);
  return (
    <footer
      onFocusOut={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setShow(false);
      }}
    >
      {show && (
        <div class="suggest" aria-live="polite">
          <div>
            {invalid
              ? "Unknown command. Try sleep 7d or day YYYY-MM-DD."
              : "COMMANDS   /   1–365 days   ·   ↑ ↓ history   ·   Esc close"}
          </div>
          {(matches.length ? matches : options).map((s) => (
            <button onClick={() => run(s)}>{s}</button>
          ))}
        </div>
      )}
      <form
        class="shell"
        onSubmit={(e) => {
          e.preventDefault();
          run(line);
        }}
      >
        <label for="cmd">
          <b>brian</b>@garmin <strong>~ $</strong>
        </label>
        <input
          id="cmd"
          aria-label="Command"
          ref={input}
          value={line}
          autocomplete="off"
          spellcheck={false}
          autocapitalize="off"
          placeholder="Type a command…"
          onInput={(e) => {
            setLine(e.currentTarget.value);
            setShow(true);
            setInvalid(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Tab" && !e.shiftKey && line && matches[0] && matches[0] !== line) {
              e.preventDefault();
              setLine(matches[0]);
              setShow(true);
              setInvalid(false);
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              index.current = Math.max(
                0,
                Math.min(history.current.length, index.current + (e.key === "ArrowUp" ? -1 : 1)),
              );
              setLine(history.current[index.current] ?? "");
              setShow(false);
            }
          }}
        />
        {line && <button>Run ↵</button>}
        <span>
          <kbd>/</kbd> Focus
        </span>
        {path === "/" && (
          <span>
            <kbd>J</kbd>
            <kbd>K</kbd> Panes
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            setShow(!show);
            input.current?.focus();
          }}
        >
          <kbd>?</kbd> Commands
        </button>
      </form>
    </footer>
  );
}
