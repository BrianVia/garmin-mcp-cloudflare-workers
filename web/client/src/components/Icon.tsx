const paths = {
  pulse: "M2 12h5l3-9 4 18 3-9h5",
  sleep: "M20.5 14.6A9 9 0 0 1 9.4 3.5 9 9 0 1 0 20.5 14.6ZM17 2v6m-3-3h6",
  heart: "M12 21C8 17 2 13 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 5-6 9-10 13Z",
  stress: "M2 7q2-3 5 0t5 0 5 0 5 0M2 12q2-3 5 0t5 0 5 0 5 0M2 17q2-3 5 0t5 0 5 0 5 0",
  battery: "M2 7h17v10H2zM22 10v4M6 10v4m4-4v4m4-4v4",
  activity: "M14 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM5 10l3-3 5 1 3 4h5m-8-4-3 6 5 3v5M2 19h5l3-5",
  training: "m3 16 5 5m-7-8 10 10M13 1l10 10m-7-8 5 5M7 17 17 7",
  trends: "M3 19V5m0 14h18M6 14l5-5 4 3 6-7m-5 0h5v5",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
  next: "m9 6 6 6-6 6", prev: "m15 6-6 6 6 6",
  arrow: "M5 19 19 5M6 5h13v13", menu: "M3 6h18M3 12h18M3 18h18",
  pause: "M8 5v14m8-14v14", play: "M6 4v16l13-8z",
  restart: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  log: "M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12",
  sun: "M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 3v4M2 9l3 2m17-2-3 2",
  signal: "M3 19v-2m6 2v-6m6 6V9m6 10V5",
  bell: "M3 17h18l-2-4V9a7 7 0 0 0-14 0v4zM10 21h4",
  oxygen: "M12 2C10 6 5 10 5 15a7 7 0 1 0 14 0C19 10 14 6 12 2Zm-3 13q0 3 3 3",
  load: "M3 5h3v14H3zM10 5h3v14h-3zM17 5h3v14h-3z",
  target: "M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 12h.01",
  steps: "M4 14Q1 4 7 3q4 0 2 11ZM5 17h4v3H5zM15 12Q13 2 18 2q5 2 2 10Zm0 3h4v3h-4z",
};
export type SymbolName = keyof typeof paths;
export function Icon({ name, size = 18 }: { name: SymbolName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width={name === "pause" ? 4 : 1.8} stroke-linecap="round" stroke-linejoin="round">
    <path d={paths[name]} />
  </svg>;
}
