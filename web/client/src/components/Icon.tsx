const paths = {
  ask: "M10 3Q10 13 1 13Q10 13 10 22Q10 13 19 13Q10 13 10 3ZM19 1v6m-3-3h6",
  send: "M12 20V4M5 11l7-7 7 7",
  pin: "M8 3h8l-1 7 4 4H5l4-4zM12 14v8",
  overview: "M3 5q0-2 2-2h4v7H3zM15 3h4q2 0 2 2v5h-6zM3 14h6v7H5q-2 0-2-2zM15 14h6v5q0 2-2 2h-4z",
  sleep: "M20.9 14A9 9 0 0 1 10 3a9.2 9.2 0 1 0 10.9 11ZM17 2v6m-3-3h6",
  heart: "M12 21C3 15 2 12 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 4-1 7-10 13Z",
  hrv: "M2 12h4l3-9 5 18 3-12 2 3h3",
  stress: "M2 8q2-3 5 0t5 0 5 0 5 0M2 13q2-3 5 0t5 0 5 0 5 0M2 18q2-3 5 0t5 0 5 0 5 0",
  training: "M4 20v-6M12 20V9M20 20V4",
  activity: "M17 4a1.6 1.6 0 1 0-3.2 0A1.6 1.6 0 0 0 17 4ZM5 11l3-4 5 1 3 5h4M13 8l-4 6 5 2 1 6M2 20h4l2-3",
  trends: "M2 18l7-7 4 4 8-9M14 6h7v7",
  battery: "M13 2 4 14h7l-1 8 10-13h-8z",
  date: "M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM8 3v4m8-4v4M3 10h18",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  lock: "M7 10V7a5 5 0 1 1 10 0v3M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM12 14v3",
  next: "M9 5l7 7-7 7", back: "M15 5l-7 7 7 7", close: "M6 6l12 12M18 6 6 18",
  more: "M5 12h.2M12 12h.2M19 12h.2",
};

export type Glyph = keyof typeof paths;
export function Icon({ name, size = 22 }: { name: Glyph; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width={name === "more" ? 4 : name === "training" ? 3 : 1.9} stroke-linecap="round" stroke-linejoin="round">
    <path d={paths[name]} />
  </svg>;
}
