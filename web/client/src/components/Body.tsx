import { useState } from "preact/hooks";
import type { TonalStatus } from "../../../src/routes/tonal";
import { type Region, type bodyState } from "../lib/body";

type Status = ReturnType<typeof bodyState>["status"];
type Props = {
  status: Status;
  tonal?: TonalStatus;
  highlights: Region[];
  open: (r: Region) => void;
};

// Draw one side from the midline out. Separate lobes keep the major muscle boundaries visible.
const shoulder = "M37 70Q53 66 61 81Q65 92 64 105Q52 102 43 95Q43 80 37 70Z";
const calves = "M17 307Q18 321 12 335Q9 353 25 373Q31 341 28 320Z M29 317Q33 341 27 374Q40 366 42 348Q42 328 37 310Z";
const front: [Region, string][] = [
  ["Shoulders", shoulder],
  ["Chest", "M2 79Q14 72 36 72Q43 77 43 96Q39 111 14 109Q2 109 2 102Z"],
  ["Biceps", "M45 99Q57 100 64 109Q68 120 69 145Q51 142 47 127Q44 117 45 99Z M48 131Q53 140 65 146L53 151Z"],
  [
    "Abs",
    "M2 112L18 111Q22 114 20 125L2 128Z M2 130L19 128L18 143L2 145Z M2 147L17 145L17 161L2 162Z M2 164L17 164Q20 180 2 198Z",
  ],
  ["Obliques", "M21 113Q33 113 41 104L36 128L22 140Z M21 143L35 132Q31 153 36 170L23 185Q17 164 21 143Z"],
  [
    "Quads",
    "M38 179Q50 213 43 254L36 287Q37 248 30 222Z M23 198L35 184Q27 224 33 257Q34 282 26 293Q15 275 17 248Z M2 213L20 198Q9 239 15 273Q21 288 15 297Q7 298 7 275Z",
  ],
  ["Cardio", "M15 311L23 323Q19 353 23 391Q9 355 12 335Z M33 315Q41 320 41 345L32 386L29 352Z"],
];
const back: [Region, string][] = [
  ["Shoulders", shoulder],
  [
    "Back",
    "M2 53L11 50Q11 62 36 69Q26 96 2 122Z M36 74Q43 86 43 99Q41 132 22 151L4 168L4 126Q26 99 36 74Z M6 170L31 144L37 176L2 192Z",
  ],
  ["Triceps", "M45 99Q53 103 62 106Q68 116 68 145Q62 129 55 122L53 144Q44 123 45 99Z"],
  ["Glutes", "M2 196Q32 167 40 187Q49 202 40 222Q8 234 2 215Z"],
  ["Hamstrings", "M6 224Q17 231 27 229Q27 264 15 294Q9 289 6 259Z M30 229L43 223Q46 247 37 295L25 281Z"],
  ["Calves", calves],
];
const outline =
  "M0 36L12 40Q10 58 18 60L37 68Q60 64 64 89L65 109Q68 118 68 134L71 145Q79 154 81 173L89 201L99 216Q104 225 101 225L94 219L101 239Q101 246 97 239L90 226L96 243Q96 248 92 242L85 228L91 243Q91 247 87 242L81 229L85 240Q84 244 80 237L75 223L77 205Q65 186 56 166L52 146Q43 129 43 106Q31 135 35 158Q45 187 46 219Q47 245 39 282L38 305Q46 339 40 356Q33 386 34 407L46 425Q52 434 41 435L23 435Q18 435 19 423L22 409Q23 389 13 366Q7 350 12 324L11 310Q7 302 7 282L2 238L0 221";
const head = "M0 4Q24 4 20 29Q25 26 20 38L17 39Q15 49 5 54H-5Q-15 49 -17 39L-20 38Q-25 26 -20 29Q-24 4 0 4Z";
const colors = {
  Ready: ["#a6f7ed", "#37c6c0", "#128b9e"],
  Steady: ["#ffedb2", "#ffb655", "#de7951"],
  Recover: ["#ffc5bc", "#fc797e", "#cc4267"],
  Locked: ["#edf3ff", "#b1c1df", "#8192bd"],
  Missing: ["#e7ebf7", "#c1c9d9", "#8591a7"],
};

export function Body({ status, tonal, highlights, open }: Props) {
  const [hover, setHover] = useState<Region>();
  function label(r: Region) {
    const score = tonal?.readiness[r];
    return [r, score != null && Math.round(score), status[r]].filter((v) => v !== false).join(" · ");
  }
  function target(r: Region) {
    return {
      role: "button" as const,
      tabindex: 0,
      "aria-label": label(r),
      "data-region": r,
      class:
        "part " + (hover === r || highlights.includes(r) ? "lit" : highlights.length && r !== "Energy" ? "muted" : ""),
      onPointerEnter: () => {
        if (r !== "Energy") setHover(r);
      },
      onPointerLeave: () => setHover(undefined),
      onFocus: () => setHover(r),
      onBlur: () => setHover(undefined),
      onClick: () => open(r),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open(r);
        }
      },
    };
  }
  return (
    <div class="anatomy">
      <svg viewBox="-222 0 444 448" aria-label="Front and back body map">
        <defs>
          {Object.entries(colors).map(([id, stops]) => (
            <radialGradient id={id} cx=".39" cy=".32" r=".76">
              {stops.map((color, i) => (
                <stop offset={i * 0.5} stop-color={color} />
              ))}
            </radialGradient>
          ))}
          <pattern id="stripes" patternUnits="userSpaceOnUse" width="6" height="6">
            <path d="M-1 1L1 -1M0 6L6 0M5 7L7 5" stroke="#fff" opacity=".57" stroke-width="1.4" />
          </pattern>
          <pattern id="points" patternUnits="userSpaceOnUse" width="6" height="6">
            <circle cx="3" cy="3" r="1" fill="white" opacity=".7" />
          </pattern>
        </defs>
        {[front, back].map((parts, i) => (
          <g transform={`translate(${i ? 112 : -112} 1)`}>
            <g {...target("Energy")} fill="url(#Locked)" stroke="#ffffffba" stroke-width="1.2">
              <ellipse rx="108" ry="219" cy="220" fill="transparent" stroke="none" />
              {[1, -1].map((sign) => (
                <g transform={`scale(${sign} 1)`}>
                  <path d={outline} />
                  <path
                    d="M54 151Q69 153 80 194L72 186Z M19 298Q30 292 35 300L29 312L20 309Z M13 54L32 69L3 76Z"
                    fill="#f4faff62"
                    stroke="none"
                  />
                </g>
              ))}
            </g>
            {([["Head", head], ...parts] as [Region, string][]).map(([name, path]) => {
              const level = status[name];
              const pattern =
                level === "Ready" || level === "Missing" ? null : level === "Steady" ? "points" : "stripes";
              return (
                <g {...target(name)} stroke="white" stroke-width="1.2" stroke-linejoin="round">
                  {(name === "Head" ? [1] : [1, -1]).map((sign) => (
                    <g transform={`scale(${sign} 1)`}>
                      <path d={path} fill={`url(#${level})`} />
                      {pattern && <path d={path} fill={`url(#${pattern})`} />}
                    </g>
                  ))}
                </g>
              );
            })}
            {!i && (
              <g {...target("Cardio")} transform="translate(-19 94)">
                <circle r="14" fill={`url(#${status.Cardio})`} stroke="white" stroke-width="2" />
                <path d="M0 -8V0M-5 2L0 -2L5 2" stroke="white" stroke-width="1.8" fill="none" />
                <path d="M-3 -5Q-8 -4 -9 5Q-9 9 -3 6ZM3 -5Q8 -4 9 5Q9 9 3 6Z" fill="white" />
              </g>
            )}
            {!i && (
              <g {...target("Heart")} transform="translate(19 94)">
                <circle r="15" fill={`url(#${status.Heart})`} stroke="white" stroke-width="2" />
                <path d="M0 8C-19 -5 -6 -12 0 -5C6 -12 19 -5 0 8Z" fill="white" />
              </g>
            )}
          </g>
        ))}
      </svg>
      {hover && <output>{label(hover)}</output>}
    </div>
  );
}
