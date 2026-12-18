const strokes = {
  battery: "M8 6H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3m7 0h4a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3m8 4v4M13 3l-5 10h6l-5 8",
  sleep: "M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11ZM17 2v6m-3-3h6",
  hrv: "M2 10v4m4-9v14m4-16v18m4-13v8m4-11v14m4-9v4",
  resting: "M12 21 3.6 12.5C-2 5.5 7 0 12 6c5-6 14-.5 8.4 6.5Z",
  stress: "M2 7q3-3 7-1t7 1 6-2M2 13q3-3 7-1t7 1 6-2M2 19q3-3 7-1t7 1 6-2",
  load: "M3 19v-4m6 4V9m6 10V5m6 14V2",
  next: "m9 5 7 7-7 7",
  prev: "m15 5-7 7 7 7",
  close: "M5 5l14 14M5 19 19 5",
  arrow: "M5 19 19 5M6 5h13v13",
  lock: "M7 10V7a5 5 0 0 1 10 0v3m-12 0h14v11H5zM12 14v3",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
  save: "M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6M12 7v.4",
  run: "M17 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0ZM4 11l3-4 6 1 3 5h5M13 8l-4 6 6 2v6M9 14l-3 5H2",
  pause: "M9 5v14m6-14v14", play: "M7 4v16l12-8z",
  menu: "M3 8h18M3 16h18",
};
export function Icon({ name, size = 18 }: { name: keyof typeof strokes; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d={strokes[name]} /></svg>;
}
