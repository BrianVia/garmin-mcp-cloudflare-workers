import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { useLocation } from "preact-iso";

const links = [
  ["/", "Morning brief"], ["/sleep", "Sleep"], ["/heart-rate", "Heart rate"],
  ["/stress", "Stress & Body Battery"], ["/activities", "Activities"],
  ["/training", "Training"], ["/trends", "Trends"],
] as const;

const paths = {
  back: "m15 6-6 6 6 6", forward: "m9 6 6 6-6 6", down: "M12 3v17m-7-7 7 7 7-7",
  more: "M5 19 19 5M6 5h13v13", close: "M5 5l14 14M5 19 19 5",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3",
  menu: "M3 8h18M3 16h18",
  sleep: "M21 14A9.4 9.4 0 0 1 10 3 9.4 9.4 0 1 0 21 14Z",
  hrv: "M2 12h5l3-9 4 18 3-9h5",
  heart: "M12 21C7 17 2 13 2 8a5 5 0 0 1 10-1A5 5 0 0 1 22 8c0 5-5 9-10 13Z",
  energy: "M14 2 4 14h7l-1 8 10-12h-7Z",
  stress: "M2 7q2.5-4 10 0t10 0M2 12q2.5-4 10 0t10 0M2 17q2.5-4 10 0t10 0",
  load: "M4 20v-5m5 5V9m5 11V5m5 15V2",
  run: "M16 4a1.5 1.5 0 1 0 0 .01M5 9l4-3 5 2 3 4h4M13 8l-3 6 6 2v6M9 17l-2 3H2",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
    <path d={paths[name]} />
  </svg>;
}

export function Sheet({ title, close, children }: {
  title: string; close: () => void; children: ComponentChildren;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} aria-label={title} onClose={close}
    onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
    <div class="sheet">
      <header><span class="kicker">{title}</span>
        <button aria-label="Close" onClick={() => ref.current?.close()}><Icon name="close" /></button>
      </header>
      {children}
    </div>
  </dialog>;
}

export function Nav({ children, compare }: { children?: ComponentChildren; compare?: () => void }) {
  const [menu, setMenu] = useState(false);
  const { path } = useLocation();
  return <header class={compare ? "mast fixed" : "mast"}>
    <a href="/" class="brand" aria-label="Daybreak home"><img src="/favicon.svg" width="35" height="35" alt="" />
      <span>Daybreak</span></a>
    {children}
    <div class="actions">
      {compare && <button onClick={compare} aria-label="Compare with Oura"><Icon name="lock" /> Oura</button>}
      <button onClick={() => setMenu(true)} aria-label="All data"><span>All data</span><Icon name="menu" /></button>
    </div>
    {menu && <Sheet title="All data" close={() => setMenu(false)}>
      <nav class="directory">
        {links.map(([url, label]) => <a href={url} key={url} aria-current={path === url ? "page" : undefined}
          onClick={() => setMenu(false)}>{label}<Icon name="more" /></a>)}
        {compare && <button onClick={() => { setMenu(false); compare(); }}>Oura comparison<Icon name="lock" /></button>}
        <a href="/docs" target="_blank" rel="noopener">API docs<Icon name="more" /></a>
      </nav>
    </Sheet>}
  </header>;
}
