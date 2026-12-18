import { useEffect, useRef, useState } from "preact/hooks";
import { offset, todayET, validDay } from "../lib/flight";
import { formatDateFull } from "../lib/format";
import { Icon } from "./Icon";

const et = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/New_York" });
function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) setNow(new Date()); }, 10000);
    return () => clearInterval(timer);
  }, []);
  return <span class="clock"><Icon name="clock" size={16} />{et.format(now)} ET</span>;
}

export function Heading({ date, setDate, onPreview }: {
  date: string; setDate: (day: string) => void; onPreview?: (day: string) => void;
}) {
  const today = todayET();
  const daysBack = (Date.parse(today) - Date.parse(date)) / 86400000;
  const scale = useRef<HTMLDivElement>(null);
  const width = useRef(0);
  const [preview, setPreview] = useState("");
  function scrub(dx: number) {
    const day = offset(date, Math.round(-dx / width.current));
    const target = day > today ? today : day;
    scale.current!.style.transform = `translateX(${Math.max(dx, -daysBack * width.current)}px)`;
    if (target === preview) return;
    setPreview(target);
    onPreview?.(target);
  }
  function reset() {
    scale.current!.style.transform = "";
    setPreview("");
    onPreview?.("");
  }
  const start = useRef(0);
  const select = (day: string) => { if (validDay(day)) setDate(day); };
  const step = (n: number) => select(offset(date, n));
  return (
    <div class="heading">
      <div class="picker">
        <Icon name="calendar" />{formatDateFull(preview || date)} {(preview || date).slice(0, 4)}
        <input type="date" aria-label="Select flight date" min="1900-01-01" max={today} value={date}
          onChange={e => select(e.currentTarget.value)} />
      </div>
      <div class="heading-control">
        <button aria-label="Previous day" onClick={() => step(-1)}><Icon name="prev" /></button>
        <div class="tape" role="slider" tabIndex={0} aria-label="Drag or use arrow keys to change day"
          aria-valuetext={date} aria-valuemin={0} aria-valuenow={(Date.parse(date)-Date.parse("1900-01-01"))/86400000}
          aria-valuemax={(Date.parse(today)-Date.parse("1900-01-01"))/86400000}
          onKeyDown={e => {
            if (e.key === "ArrowLeft" || e.key === "ArrowDown") step(-1);
            else if (e.key === "ArrowRight" || e.key === "ArrowUp") step(1);
            else if (e.key === "End") setDate(today);
            else return;
            e.preventDefault();
          }}
          onPointerDown={e => {
            width.current = scale.current!.querySelector("span")!.offsetWidth;
            start.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={e => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e.clientX - start.current);
          }}
          onPointerCancel={reset}
          onPointerUp={e => {
            const box = e.currentTarget.getBoundingClientRect();
            const dx = e.clientX - start.current;
            const n = Math.round((Math.abs(dx) < 6 ? e.clientX - box.left - box.width/2 : -dx) / width.current);
            reset();
            select(offset(date, Math.min(n, daysBack)));
          }}>
          <div ref={scale} class="scale">
            {Array.from({ length: 27 }, (_, i) => {
              const day = offset(date, i - 13);
              return <span key={day} class={day > today ? "future" : day === (preview || date) ? "selected" : ""}>
                {day === today ? "Today" : formatDateFull(day).replace(/, [A-Za-z]+/, "")}
              </span>;
            })}
          </div>
        </div>
        <button aria-label="Next day" disabled={date === today} onClick={() => step(1)}><Icon name="next" /></button>
      </div>
      <div class="time">{date !== today && <button onClick={() => setDate(today)}>Today</button>}<Clock /></div>
    </div>
  );
}
