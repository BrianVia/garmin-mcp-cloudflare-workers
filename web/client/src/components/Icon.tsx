const paths = {
  battery: "M13 2 4 14h7l-1 8 10-12h-8z",
  sleep: "M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14ZM17 3v5m-2.5-2.5h5",
  heart: "M20 12c5-8-4-13-8-7-4-6-13-1-8 7m2.5 3 5.5 6 5.5-6M2 12h6l2-4 3 8 2-4h7",
  hrv: "M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4",
  stress: "M2 8c5-6 6 5 12-1s7 0 8 0M2 13c5-6 6 5 12-1s7 0 8 0M2 18c5-6 6 5 12-1s7 0 8 0",
  load: "M4 20v-5m5 5V9m5 11V5m5 15V2",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
  lanes:
    "M3 6h8m4 0h6M3 12h3m4 0h11M3 18h11m4 0h3M13 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4M8 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4M16 16a2 2 0 1 0 0 4 2 2 0 1 0 0-4",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2",
  pin: "m14 3 7 7-4 1-4 5v4l-9-9h4l5-4zM9 15l-6 6",
  walk: "M14 2a1.5 1.5 0 1 1-.1 0M5 13l2-4 5-2 4 5h3m-7-5-2 7 5 3 1 5M9 17l-4 5",
  run: "M16 2a1.5 1.5 0 1 1-.1 0M5 10l3-4 5 1 4 5h4m-8-5-4 7 6 2 1 6M8 16l-3 3H1",
  left: "m14 6-6 6 6 6",
  right: "m10 6 6 6-6 6",
  down: "m6 10 6 6 6-6",
  up: "m6 14 6-6 6 6",
  arrow: "M5 19 19 5M6 5h13v13",
  close: "M5 5l14 14M5 19 19 5",
  menu: "M3 5h18M3 12h18M3 19h18",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  mouse: "M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4",
  cursor: "m4 3 16 9-8 1-3 8z",
  timeline: "M3 12h4l3-8 4 16 3-8h4",
  drag: "M2 12h20m-5-5 5 5-5 5M7 7l-5 5 5 5",
};
export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linejoin="round"
      stroke-linecap="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
