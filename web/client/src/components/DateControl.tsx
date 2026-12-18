import { addDays, localToday } from "../../../src/brief";
import { formatDateFull } from "../lib/format";
import { useQueryState } from "../lib/useQueryState";
import { Icon } from "./Icon";

export function useDate() {
  const today = localToday();
  const [date, setDate] = useQueryState("date", today);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today && Number.isFinite(Date.parse(date)) && addDays(date, 0) === date;
  const day = valid ? date : today;
  return { day, controls: (
    <div class="date-control">
      <button aria-label="Previous day" onClick={() => setDate(addDays(day, -1))}><Icon name="prev" /></button>
      <label><Icon name="calendar" size={16} />{formatDateFull(day)}, {day.slice(0,4)}
        <input aria-label="Select date" type="date" value={day} max={today}
          onChange={e => { if (e.currentTarget.value) setDate(e.currentTarget.value); }} />
      </label>
      <button aria-label="Next day" disabled={day === today} onClick={() => setDate(addDays(day, 1))}><Icon name="next" /></button>
      <button disabled={day === today} onClick={() => setDate(today)}>Today</button>
    </div>
  ) };
}
