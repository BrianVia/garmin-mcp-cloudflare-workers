interface Props {
  data: number[];
  color?: string;
}

export function Sparkline({ data, color = "var(--rust)" }: Props) {
  if (!data.length) return null;
  const min = Math.min(...data);
  const range = Math.max(...data) - min || 1;
  const bars = data.map((v) => "▁▂▃▄▅▆▇█"[Math.round(((v - min) * 7) / range)]).join("");
  return (
    <div class="sparkline" style={{ color }} aria-label={`Low ${min}, high ${Math.max(...data)}`}>
      <svg viewBox="0 0 180 28" preserveAspectRatio="none" aria-hidden="true">
        <text x="0" y="23" textLength="180" lengthAdjust="spacingAndGlyphs" fill="currentColor" font-size="23">
          {bars}
        </text>
      </svg>
    </div>
  );
}
