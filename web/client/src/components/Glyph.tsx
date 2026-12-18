const paths = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  sleep: "M21 14A9.4 9.4 0 0 1 10 3a9.4 9.4 0 1 0 11 11ZM17 3v6m-3-3h6",
  heart: "M3 10C1 4 8 1 12 7c4-6 11-3 9 3M2 13h6l2-4 4 8 2-4h6M5 15l7 6 7-6",
  hrv: "M2 12h4l3-8 5 16 3-11 2 3h3",
  stress: "M2 10a10 10 0 0 1 20 0M5 13a7 7 0 0 1 14 0M8 16a4 4 0 1 1 8 0M12 16v5",
  battery: "M8 5H3v14h5m8-14h3v14h-5m8-9v4M14 2 8 13h5l-3 9 7-12h-5z",
  activities: "M2 19 9 6l5 8 3-5 5 10z",
  training: "M3 19v-6h3v6zM10 19V8h3v11zM17 19V3h3v16z",
  trends: "M2 18 9 11l4 4 9-10m-7 0h7v7",
};

export type GlyphName = keyof typeof paths;

export function Glyph({ name }: { name: GlyphName }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
