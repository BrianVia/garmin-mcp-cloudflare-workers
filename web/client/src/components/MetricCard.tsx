import { Count } from "./Count";
import { Glyph, type GlyphName } from "./Glyph";
import type { ComponentChildren } from "preact";

interface Props {
  label: string;
  icon?: GlyphName;
  value: string | number;
  unit?: string;
  sub?: string;
  color?: string;
  href?: string;
  children?: ComponentChildren;
}

export function MetricCard({ label, icon, value, unit, sub, color, href, children }: Props) {
  const inner = (
    <>
      <div class="label">
        {icon ? <Glyph name={icon} /> : <span />}
        {label}
      </div>
      <div class="value" style={color ? { color } : undefined}>
        {typeof value === "number" ? <Count value={value} /> : value}
        {unit && <span class="unit">{unit}</span>}
      </div>
      {sub && <div class="sub">{sub}</div>}
      <div class="spacer" />
      {children}
    </>
  );

  if (href) {
    return (
      <a href={href} class="card card-link" style={{ "--signal": color }}>
        {inner}
      </a>
    );
  }

  return <div class="card" style={{ "--signal": color }}>{inner}</div>;
}
