import { memo } from "preact/compat";

// Each ribbon is one SVG layer. Only its transform changes while it drifts.
export const Wave = memo(function Wave() {
  return (
    <svg class="wave" viewBox="0 0 1440 380" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="wave" x1="0" x2="1">
          <stop stop-color="#1e69ff" />
          <stop offset=".14" stop-color="#449fff" />
          <stop offset=".36" stop-color="#7edbff" stop-opacity=".05" />
          <stop offset=".61" stop-color="#98c2ff" stop-opacity=".05" />
          <stop offset=".86" stop-color="#6854ff" />
          <stop offset="1" stop-color="#3652ff" />
        </linearGradient>
      </defs>
      {[0, 1].map((layer) => (
        <g
          key={layer}
          fill="none"
          stroke="url(#wave)"
          stroke-width={layer ? 1.2 : 1}
          opacity={layer ? 0.38 : 0.63}
          stroke-dasharray={layer ? "1 4" : undefined}
        >
          {Array.from({ length: 66 }, (_, i) => {
            const t = i / 65;
            const bend = Math.sin(t * Math.PI);
            return (
              <path
                key={i}
                d={
                  layer
                    ? `M-15 ${310 - t * 150} C150 ${390 - t * 290},174 ${10 + t * 200},380 200 S800 210,1060 207 S1260 ${360 - t * 430},1460 ${152 + t * 200}`
                    : `M-15 ${170 - 135 * bend + 75 * t} C140 ${360 * t - 120 * bend},190 ${330 - 75 * t},375 ${210 - 20 * t} S800 207,1040 207 S1270 ${320 - 370 * t},1460 ${75 + 170 * t - 110 * bend}`
                }
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
});
