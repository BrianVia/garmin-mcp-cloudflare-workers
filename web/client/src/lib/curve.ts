// Horizontal tangents prevent overshoot between measured samples.
export function curve(ys: number[], width = 600) {
  const step = width / Math.max(ys.length - 1, 1);
  return ys.map((y, i) => i === 0 ? `M0 ${y}` :
    `C${(i - .56) * step} ${ys[i - 1]} ${(i - .44) * step} ${y} ${i * step} ${y}`).join("");
}
