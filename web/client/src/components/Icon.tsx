const paths = {
  heart: "M12 21 3 12C-2 5 7 0 12 7 17 0 26 5 21 12Z",
  battery: "M3 6h16v12H3zM22 10v4M7 10v4m4-4v4m4-4v4",
  sleep: "M20.5 14A9 9 0 0 1 10 3.5a9 9 0 1 0 10.5 10.5ZM17 2v6m-3-3h6",
  pulse: "M1 12h5l3-9 5 18 3-9h6",
  stress: "M2 8q3-4 7 0t7 0 6 0M2 13q3-4 7 0t7 0 6 0M2 18q3-4 7 0t7 0 6 0",
  load: "M3 19v-4h3v4zM10 19V9h3v10zM17 19V4h3v15z",
  run: "M14 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0M4 11l3-4 6 1 4 4 5-1M13 8l-4 6 6 2 1 6M9 14l-3 4H1",
  calendar: "M3 5h18v16H3zM3 10h18M7 3v4m10-4v4",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  next: "M9 5l7 7-7 7",
  prev: "M15 5l-7 7 7 7",
  caution: "M12 2 1 21h22zM12 9v5m0 3v.3",
  check: "m4 12 5 5 11-11",
  menu: "M3 6h18M3 12h18M3 18h18",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3",
  target: "M2 8V3h5m10 0h5v5m0 8v5h-5M7 21H2v-5M7 12h10M12 7v10",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l4 2",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v6m0-10v.4",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none"
    stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">
    <path d={paths[name]} />
  </svg>;
}
