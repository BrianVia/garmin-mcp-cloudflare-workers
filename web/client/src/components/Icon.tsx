const paths = {
  sleep: "M20.9 13A9 9 0 1 1 11 3a7 7 0 0 0 9.9 10Z M17 2v5m-2.5-2.5h5",
  readiness: "M3 17a10 10 0 1 1 18 0M12 14l5-6M5 14h1m1-6 1 1m4-4v1m6 8h1M14 16a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  battery: "M14 5h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8M8 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h7m12 5v4M13 8l-4 5h5l-4 4",
  hrv: "M1 12h5l3-9 5 18 3-12 2 3h4",
  resting: "M12 21 3 12C-3 4 8 0 12 7c4-7 15-3 9 5Z",
  stress: "M3 6q2-3 6 0t6 0 6 0M3 12q2-3 6 0t6 0 6 0M3 18q2-3 6 0t6 0 6 0",
  load: "M4 20v-5m5 5V9m5 11V5m5 15V2",
  run: "M15 4a1.5 1.5 0 1 1 3 0 1.5 1.5 0 1 1-3 0M5 10l3-3h5l3 5h4M13 7l-3 7 5 2 2 6M10 14l-3 5H2",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm6 4v3",
  pin: "M15 2l7 7-3 1-5 5-1 5-9-9 5-1 5-5zM8 16l-6 6",
  ask: "M10 3c1 7 2 8 9 9-7 1-8 2-9 9-1-7-2-8-9-9 7-1 8-2 9-9ZM19 2v5m-2.5-2.5h5",
  date: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4",
  next: "m9 6 6 6-6 6",
  prev: "m15 6-6 6 6 6",
  up: "M12 20V4m-7 7 7-7 7 7",
  go: "M5 19 19 5M6 5h13v13",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M5 19 19 5",
  table: "M3 4h18v16H3ZM3 9h18M3 14h18M10 9v11",
  ring: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15.5 4 14 7h-4L8.5 4",
};
export type SymbolName = keyof typeof paths;
export function Icon({ name, size = 18 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.85"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
