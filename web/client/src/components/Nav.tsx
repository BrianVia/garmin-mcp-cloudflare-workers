import { useLocation } from "preact-iso";
import { useRef, useState } from "preact/hooks";
import { Wave } from "./Wave";
import { Icon } from "./Icon";

const links = [
  ["/", "Ask coach"],
  ["/sleep", "Sleep"],
  ["/heart-rate", "Heart"],
  ["/stress", "Stress"],
  ["/activities", "Activities"],
  ["/training", "Training"],
  ["/trends", "Trends"],
] as const;

export function Nav() {
  const { path } = useLocation();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  return (
    <>
      {path !== "/" && (
        <div class="ribbon">
          <Wave />
        </div>
      )}
      <header
        class="masthead"
        onFocusOut={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            setOpen(false);
            menu.current?.focus();
          }
        }}
      >
        <a href="/" class="brand" onClick={() => setOpen(false)}>
          <img src="/favicon.svg" width="35" alt="" />
          Tempo
        </a>
        <nav class={open ? "links open" : "links"} aria-label="Health">
          {links.map(([href, label]) => (
            <a key={href} href={href} aria-current={path === href ? "page" : undefined} onClick={() => setOpen(false)}>
              {href === "/" && <Icon name="ask" />}
              {label}
            </a>
          ))}
        </nav>
        <div class="owner">
          <a href="/oura" aria-current={path === "/oura" ? "page" : undefined} onClick={() => setOpen(false)}>
            <Icon name="ring" size={17} /> Oura
          </a>
          <span class="avatar" aria-label="Brian Via">
            BV
          </span>
          <button
            class="menu"
            ref={menu}
            aria-label="Navigation"
            aria-expanded={open}
            onClick={() => {
              setOpen(!open);
              if (!open)
                requestAnimationFrame(() => document.querySelector<HTMLAnchorElement>(".links.open a")?.focus());
            }}
          >
            <Icon name={open ? "close" : "menu"} size={22} />
          </button>
        </div>
      </header>
    </>
  );
}
