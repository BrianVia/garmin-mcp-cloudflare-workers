import { addDays, localNowIso, TIMEZONE } from "../../../src/brief";

export interface Sample { timestamp_gmt: number; value: number }

export function midnight(day: string) {
  // 04:00 UTC is at or just before Eastern midnight, even on DST changeovers.
  const offset = localNowIso(new Date(day + "T04:00:00Z")).slice(-6);
  return Date.parse(day + "T00:00:00" + offset);
}

export function dayWindow(day: string) {
  const start = midnight(day);
  const end = midnight(addDays(day, 1));
  return { start, end, duration: end - start };
}

const et = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit" });
export const timeET = (ms: number) => et.format(ms);

export function alerts(score?: number, battery?: number, stress?: number, status?: string) {
  return [
    { rule: "Readiness below 25", active: score != null && score < 25 },
    { rule: "Body Battery at 20 or less", active: battery != null && battery <= 20 },
    { rule: "Average stress above 50", active: stress != null && stress > 50 },
    { rule: "Garmin HRV low or unbalanced", active: ["LOW", "POOR", "UNBALANCED"].includes(status ?? "") },
  ];
}

export function trace(points: Sample[], start: number, duration: number) {
  const samples = points.filter(p => p.timestamp_gmt >= start && p.timestamp_gmt < start + duration && p.value != null);
  const values = samples.map(p => p.value);
  const low = Math.floor(Math.min(...values) / 10) * 10;
  const high = Math.max(low + 10, Math.ceil(Math.max(...values) / 10) * 10);
  const segments: string[][] = [];
  const maxGap = 10 * 60_000;
  const y = (value: number) => 95 - ((value - low) / (high - low)) * 90;
  const x = (ts: number) => ((ts - start) / duration) * 1000;
  for (const [i, p] of samples.entries()) {
    if (!i || p.timestamp_gmt - samples[i - 1]!.timestamp_gmt > maxGap) segments.push([]);
    segments.at(-1)!.push(`${x(p.timestamp_gmt).toFixed(2)},${y(p.value).toFixed(2)}`);
  }
  // The cursor follows the drawn line. The readout always reports a recorded value.
  function at(ts: number) {
    const i = samples.findIndex(p => p.timestamp_gmt >= ts);
    const next = samples[i];
    if (next?.timestamp_gmt === ts) return { value: next.value, y: y(next.value) };
    const prev = samples[i - 1];
    if (!next || !prev || next.timestamp_gmt - prev.timestamp_gmt > maxGap) return null;
    const f = (ts - prev.timestamp_gmt) / (next.timestamp_gmt - prev.timestamp_gmt);
    return { value: f < 0.5 ? prev.value : next.value, y: y(prev.value + f * (next.value - prev.value)) };
  }
  return { low, high, segments, at, first: samples[0]?.timestamp_gmt, last: samples.at(-1)?.timestamp_gmt };
}

// Sleep stages are stored as UTC strings, sometimes without a zone suffix.
export function stageTime(value: string) {
  const iso = value.replace(" ", "T");
  return Date.parse(/Z$|[+-]\d\d:?\d\d$/i.test(iso) ? iso : iso + "Z");
}

export function validDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && addDays(value, 0) === value;
}
