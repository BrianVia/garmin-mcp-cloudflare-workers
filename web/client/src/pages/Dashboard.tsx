import { useEffect, useState } from "preact/hooks";
import { formatDate, formatDateFull } from "../lib/format";
import { useApi } from "../lib/hooks";
import { useQueryState } from "../lib/useQueryState";
import { Icon } from "../wall/Icon";
import { DayPanel, Details, MonthPanel, Peek } from "../wall/Panels";
import { keys, series, shift, todayET, validDate, type Metric, type WallData } from "../wall/data";
import { useWall } from "../wall/useWall";

const levels = ["Month", "Day", "Metric"];

export function Dashboard() {
  const today = todayET();
  const [query, setDate] = useQueryState("date", today);
  const date = validDate(query, today);
  const [center, setCenter] = useState(date);
  const [level, setLevel] = useState(1);
  const [metric, setMetric] = useState<Metric>("readiness");
  const [panel, setPanel] = useState<"all" | "activity" | null>(null);
  const { data, error, loading } = useApi<WallData>("/health/wall", { date: center });
  const inRange = date >= shift(center, -42) && date <= shift(center, 39);
  useEffect(() => {
    if (!inRange) setCenter(date);
  }, [date]);
  const month = level === 0;
  const year = date.slice(0, 4);
  const dayLabel = formatDateFull(date) + (year === today.slice(0, 4) ? "" : ", " + year);
  const forward = date === today
    ? month ? "Today" : "30-day overview"
    : month ? "Next 30 days" : "Next day";
  function choose(day: string) {
    setDate(day > today ? today : day);
    if (month) setLevel(1);
  }
  function move(steps: number) {
    const next = shift(date, steps * (month ? 30 : 1));
    if (next < "1900-01-01") return false;
    if (date === today && steps > 0) setLevel(month ? 1 : 0);
    else setDate(next > today ? today : next);
    return next < today;
  }
  function zoom(steps: number, target?: Element) {
    if (steps > 0 && level === 1) {
      const k = target?.closest<HTMLElement>("[data-key]")?.dataset.key as Metric;
      if (keys.includes(k)) setMetric(k);
    }
    setLevel(Math.min(2, Math.max(0, level + steps)));
  }
  const wall = useWall(move, zoom);
  const pick = (k: Metric) => {
    setMetric(k);
    if (!month) setLevel(2);
  };
  const end = date > shift(today, -7) ? today : shift(date, 7);
  const ruler = Array.from({ length: 15 }, (_, i) => shift(end, i - 14));
  const mobileCenter = Math.min(11, ruler.indexOf(date));
  const rows = data && inRange && !loading && !error ? series(data, date, level === 1 ? 14 : 30) : null;
  const last = data?.activities.find(a => a.date.slice(0, 10) <= date);

  return <main class="wall" aria-label="Garmin health dashboard">
    <div class="controls">
      <div class="dateGroup">
        <button aria-label={month ? "Previous 30 days" : "Previous day"} onClick={() => move(-1)}><Icon name="left"/></button>
        <label>
          <h1 aria-live="polite">{month ? formatDate(shift(date,-29)) + " – " + formatDate(date)
            : date === today ? <>Today <span>{formatDateFull(date)}</span></> : dayLabel}</h1>
          <Icon name="calendar" size={17}/>
          <input aria-label="Go to date" type="date" value={date} max={today} min="1900-01-01"
            onClick={e => e.currentTarget.showPicker?.()}
            onChange={e => { if (e.currentTarget.value) setDate(validDate(e.currentTarget.value, today)); }}/>
        </label>
        <button aria-label={forward}
          onClick={() => move(1)}><Icon name="right"/></button>
        {date !== today && <button class="today" onClick={() => choose(today)}>Today</button>}
      </div>
      <div class="scale" role="group" aria-label="Zoom">
        {levels.map((name, i) => <button key={name} aria-pressed={level === i} onClick={() => setLevel(i)}>
          <Icon name={i === 0 ? "grid" : i === 1 ? "calendar" : "hrv"} size={15}/>{name}
        </button>)}
      </div>
    </div>
    <div class="stage" ref={wall}>
      {error ? <div role="alert">Couldn’t load Garmin data. <button onClick={() => location.reload()}>Retry</button></div>
        : !rows || !data ? <div class="loading">Reading Garmin</div>
        : [-2, -1, 0, 1, 2].map(offset => {
          const day = shift(date, offset * (month ? 30 : 1));
          const overflow = day > today;
          const summary = overflow ? (!month || date !== today) : month;
          return <article key={overflow ? 'edge' + offset : day} class="pane" data-place={offset}>
            {offset === 0 ? <div key={level} class="face">
              {month ? <MonthPanel rows={rows} metric={metric} choose={choose} pick={pick}/> :
                <DayPanel rows={rows} metric={level === 2 ? metric : "readiness"} detail={level === 2}
                  last={last} pick={pick} choose={choose} show={setPanel}/>}
            </div> : Math.abs(offset) === 1 &&
              <Peek end={overflow ? today : day} data={data} summary={summary} go={() => move(offset)}/>}
          </article>;
        })}
    </div>
    <div class="ruler" aria-label="Date timeline">
      {ruler.map((day, i) => <button key={day} aria-current={day === date ? "date" : undefined}
        aria-label={formatDateFull(day)} title={formatDateFull(day)} onClick={() => choose(day)}
        class={Math.abs(i - mobileCenter) > 3 ? "wide" : ""}>
        <span>{day === today ? "Today" : formatDate(day)}</span>
      </button>)}
    </div>
    <footer class="hint">
      <span><Icon name="drag"/>Drag to move</span>
      <span><Icon name="mouse"/>Scroll to zoom</span>
      <span><Icon name="key"/>← → Navigate <kbd>Enter</kbd> In <kbd>Esc</kbd> Out</span>
    </footer>
    <div class="touchHint">Swipe for days · Pinch to zoom</div>
    {panel && rows && data && <Details age={data.age} day={rows.at(-1)!} close={() => setPanel(null)}
      activity={panel === "activity" ? last : undefined}/>}
  </main>;
}
