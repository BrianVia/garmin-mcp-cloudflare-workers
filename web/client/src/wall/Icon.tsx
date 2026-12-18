const paths = {
  readiness: "M2 13h5l3-9 4 16 3-11 2 4h3",
  battery: "M13 2 4 14h7l-1 8 10-12h-8z",
  sleep: "M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z",
  hrv: "M2 12h4l3-8 5 16 3-12 2 4h3",
  resting: "M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z",
  stress: "M2 7q2.5-3 5 0t5 0 5 0 5 0M2 12q2.5-3 5 0t5 0 5 0 5 0M2 17q2.5-3 5 0t5 0 5 0 5 0",
  load: "M4 20v-5M9 20V9m5 11V4m5 16V7",
  walk: "M15 4a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 1 1 15 4ZM6 13l1-4 5-2 4 5 4 1M12 8l-2 6 5 3 1 5M10 14l-2 5-4 2",
  left: "m14.5 5-7 7 7 7", right: "m9.5 5 7 7-7 7", down: "m5 9 7 7 7-7",
  calendar: "M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2",
  lock: "M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 5v2",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  plus: "M12 5v14M5 12h14", minus: "M5 12h14",
  close: "m6 6 12 12M6 18 18 6", menu: "M3 7h18M3 12h18M3 17h18",
  arrow: "M5 19 19 5M6 5h13v13",
  drag: "M2 12h20M7 7l-5 5 5 5m10-10 5 5-5 5",
  mouse: "M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0ZM12 6v4",
  key: "M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d={paths[name]} /></svg>;
}
