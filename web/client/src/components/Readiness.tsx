export function Readiness({ score, level }: { score?: number; level?: string }) {
  const value = Math.min(100, Math.max(0, score ?? 0));
  return (
    <div class="dial">
      <svg viewBox="0 0 260 235" aria-hidden="true" fill="none">
        <defs>
          <linearGradient id="charge">
            <stop stop-color="#28aaff" />
            <stop offset="1" stop-color="#6cfff0" />
          </linearGradient>
        </defs>
        <circle cx="130" cy="130" r="119" stroke="currentColor" stroke-opacity=".24" stroke-dasharray="2 5.48" />
        {Array.from({ length: 61 }, (_, i) => (
          <path key={i} d={i % 5 ? "M130 15v5" : "M130 13v10"}
            transform={`rotate(${i * 4.5 - 135} 130 130)`}
            stroke={i <= value * 0.6 ? "currentColor" : "#345566"} stroke-width={i % 5 ? 1 : 2} />
        ))}
        <path d="M59.29 200.71a100 100 0 1 1 141.42 0" stroke="#193748" stroke-width="9" />
        <path class="charge" d="M59.29 200.71a100 100 0 1 1 141.42 0" stroke="url(#charge)"
          pathLength="100" stroke-width="9" stroke-dasharray="100" stroke-dashoffset={100 - value} />
        <circle cx="130" cy="130" r="87" stroke="currentColor" stroke-opacity=".35"
          stroke-dasharray="410 137" transform="rotate(135 130 130)" />
        <path d="M130 23v14" stroke="white" stroke-width="3" transform={`rotate(${value * 2.7 - 135} 130 130)`} />
        <path d="M0 130h18m224 0h18M130 0v8" stroke="currentColor" />
      </svg>
      <div>
        <span>Readiness</span>
        <strong>{score == null ? "—" : Math.round(score)}</strong>
        <span>{level?.replaceAll("_", " ") || (score == null ? "Pending" : "of 100")}</span>
      </div>
    </div>
  );
}
