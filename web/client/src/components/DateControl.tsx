import { useState } from "preact/hooks";
import { formatDate, formatMinutes } from "../lib/format";
import { Icon } from "./Icon";

export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
export function shift(date: string, count: number) {
  return new Date(Date.parse(date) + count * 86400000).toISOString().slice(0, 10);
}
export const validDay = (date: string) => /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && shift(date, 0) === date && date <= today();
export const duration = (seconds: number | null) => seconds == null ? "—" : formatMinutes(Math.round(seconds / 60));

// Keep a stable list while the user opens different dates within it.
export function useHistoryWindow() {
  const [end] = useState(() => {
    const date = new URLSearchParams(window.location.search).get("date") ?? "";
    return validDay(date) ? date : today();
  });
  return { start: shift(end, -29), end };
}

export function DateControl({ date, change }: { date: string; change: (day: string) => void }) {
  const now = today();
  return <div class="when">
    <button aria-label="Previous day" onClick={() => change(shift(date, -1))}><Icon name="prev" size={16} /></button>
    <label><Icon name="calendar" size={16} />
      {date === now ? "Today, " + formatDate(date) : new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
      <input type="date" aria-label="Portrait date" value={date} max={now} onClick={e => { if (e.isTrusted) e.currentTarget.showPicker?.(); }} onChange={e => { if (validDay(e.currentTarget.value)) change(e.currentTarget.value); }} />
    </label>
    <button disabled={date === now} aria-label="Next day" onClick={() => change(shift(date, 1))}><Icon name="next" size={16} /></button>
    {date !== now && <button onClick={() => change(now)}>Today</button>}
  </div>;
}
