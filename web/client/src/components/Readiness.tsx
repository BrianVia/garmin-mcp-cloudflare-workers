import { Count } from "./Count";

interface Ring {
  label: string;
  color: string;
  percent?: number | null;
}

export function Readiness({ score, level, rings }: { score?: number; level?: string; rings: Ring[] }) {
  const value = Math.min(100, Math.max(0, score ?? 0));
  const detail = rings.map(({ label, percent }) => label + " " + (percent == null ? "unavailable" : percent + "%")).join(", ");
  return (
    <div class="dial" title={detail}>
      <svg viewBox="-220 -220 440 440" fill="none" role="img" aria-label={detail}>
        <defs>
          <linearGradient id="charge" x2="0.8" y2="1">
            <stop stop-color="#098aff" />
            <stop offset=".48" stop-color="#00ebff" />
            <stop offset="1" stop-color="#ccffff" />
          </linearGradient>
          <radialGradient id="core">
            <stop stop-color="#0a2746" />
            <stop offset=".78" stop-color="#031327" />
            <stop offset="1" stop-color="#08516c" />
          </radialGradient>
        </defs>
        <g stroke="currentColor">
          <circle r="193" pathLength="100" stroke-dasharray=".08 .32" stroke-width="3" opacity=".55" />
          <circle r="189" pathLength="100" stroke-dasharray="5 1 .5 1 .5 17" stroke-width="3" />
          <g class="rotor">
            <circle r="132" pathLength="100" stroke-dasharray="6 1 .4 1 .4 1 .4 14.8" stroke-width="2" />
          </g>
          <circle r="210" stroke-opacity=".28" />
          <circle r="200" stroke-width="7" stroke-dasharray="1 5.283" opacity=".65" />
          <circle r="201" stroke-width="13" stroke-dasharray="1.5 61.646" />
          <g class="orbit">
            <circle r="210" pathLength="100" stroke-dasharray="8 2 1 1 1 12" stroke-width="3" />
            <circle r="215" pathLength="100" stroke-dasharray=".3 .5 .3 .5 7 41.4" />
          </g>
          <circle r="189" stroke-opacity=".4" />
          <circle r="126" stroke-width="8" stroke-dasharray="1.4 2.558" opacity=".65" />
          <circle r="110" fill="url(#core)" stroke-opacity=".35" stroke-width="8" />
          <circle r="100" stroke-opacity=".48" />
          <circle r="95" pathLength="100" stroke-dasharray=".2 .8" stroke-width="2.5" stroke-opacity=".46" />
        </g>
        <g transform="rotate(-90)">
          {rings.map(({ label, percent, color }, i) => {
            const radius = 181 - i * 11;
            const amount = Math.min(100, Math.max(0, percent ?? 0));
            return (
              <g key={label} stroke={color}>
                <circle r={radius} stroke-opacity=".13" stroke-width="4" />
                {amount > 0 && <>
                  <circle class="charge" r={radius} pathLength="100" stroke-dasharray="100"
                    stroke-dashoffset={100 - amount} stroke-width="3" />
                  <circle class="beacon" cx={radius} r="3" transform={`rotate(${amount * 3.6})`} fill="white" stroke-width="2" />
                </>}
              </g>
            );
          })}
          <circle key={value} class="charge primary" r="110" pathLength="100" stroke="url(#charge)"
            stroke-width="8" stroke-dasharray="100" stroke-dashoffset={100 - value} />
          {value > 0 && <path class="beacon" transform={`rotate(${value * 3.6})`} d="M101 0h18" stroke="white" stroke-width="3" />}
        </g>
      </svg>
      <div>
        <span>Readiness</span>
        <strong>{score == null ? "—" : <Count value={Math.round(score)} />}</strong>
        <span>{level?.replaceAll("_", " ") || (score == null ? "Pending" : "of 100")}</span>
      </div>
    </div>
  );
}
