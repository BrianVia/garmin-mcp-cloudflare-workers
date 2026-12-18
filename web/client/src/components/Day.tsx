import { useLocation } from "preact-iso";
import { formatDateFull } from "../lib/format";
import { offset } from "../lib/signals";

export function useDay() {
  const { query, path, route } = useLocation();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const date = query.date && /^\d{4}-\d\d-\d\d$/.test(query.date) && query.date <= today &&
    isFinite(Date.parse(query.date)) && offset(query.date, 0) === query.date ? query.date : today;
  const change = (value: string) => route(path + (value === today ? "" : "?date=" + value), true);
  const picker = (
    <div class="day">
      <button aria-label="Previous day" onClick={() => change(offset(date, -1))}>‹</button>
      <label>
        <svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none">
          <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2v6M16 2v6"/>
        </svg>
        {date === today ? "Today, " : ""}{date === today ? formatDateFull(date).slice(5) : formatDateFull(date)}
        {date.slice(0, 4) !== today.slice(0, 4) && ", " + date.slice(0, 4)}
        <input type="date" value={date} max={today} aria-label="Choose day"
          onChange={e => { if (e.currentTarget.value) change(e.currentTarget.value); }} />
      </label>
      <button aria-label="Next day" disabled={date === today} onClick={() => change(offset(date, 1))}>›</button>
      {date !== today && <button class="today" onClick={() => change(today)}>Today</button>}
    </div>
  );
  return { date, picker, change };
}
