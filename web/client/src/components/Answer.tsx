import { useId, useState } from "preact/hooks";
import {
  details,
  display,
  isSleep,
  metrics,
  series,
  explain,
  title,
  type Day,
  type Question,
  type Series,
} from "../lib/coach";
import { formatDate } from "../lib/format";
import type { OuraNight } from "../../../src/routes/oura";
import { Icon, type SymbolName } from "./Icon";

function Chart({ rows, q, labels }: { rows: Series; q: Question; labels: string[] }) {
  const id = useId();
  const [index, setIndex] = useState<number | null>(null);
  const values = rows.flatMap((r) => [r.value, r.compared]).filter((n) => n != null);
  if (!values.length) return null;
  const sleep = isSleep(q.metric);
  const range = Math.max(...values) - Math.min(...values);
  const step = sleep ? Math.max(15, Math.ceil(range / 3 / 15) * 15) : Math.max(1, Math.ceil(range / 3));
  const low = Math.max(0, Math.floor(Math.min(...values) / step) * step);
  const high = Math.max(low + 3 * step, Math.ceil(Math.max(...values) / step) * step);
  const x = (i: number) => (100 * i) / (rows.length - 1);
  const y = (n: number) => (100 * (high - n)) / (high - low);
  const selected = index == null ? null : rows[index];

  return (
    <div class="plot" role="group" aria-label={metrics[q.metric][0] + " comparison"}>
      {Array.from({ length: (high - low) / step + 1 }, (_, i) => {
        const value = low + i * step;
        return (
          <div class="gridline" key={i} style={{ top: y(value) + "%" }}>
            <span>{sleep ? +(value / 60).toFixed(2) + "h" : value}</span>
          </div>
        );
      })}
      <svg viewBox="0 0 500 125" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="currentColor" stop-opacity=".22" />
            <stop offset="1" stop-color="currentColor" stop-opacity=".01" />
          </linearGradient>
        </defs>
        {(["compared", "value"] as const).map((field) => {
          const line = rows
            .map((row, i) => {
              const v = row[field];
              if (v == null) return "";
              const before = rows[i - 1]?.[field];
              const px = x(i) * 5;
              const mid = (px + x(i - 1) * 5) / 2;
              return before == null
                ? `M${px} ${y(v) * 1.25}`
                : `C${mid} ${y(before) * 1.25},${mid} ${y(v) * 1.25},${px} ${y(v) * 1.25}`;
            })
            .join(" ");
          return (
            <g key={field}>
              {field === "value" && rows.every((r) => r.value != null) && (
                <path d={line + "L500 125H0Z"} fill={`url(#${id})`} />
              )}
              <path
                d={line}
                fill="none"
                stroke={field === "value" ? "currentColor" : "var(--compare)"}
                stroke-width={field === "value" ? 2.8 : 2}
                stroke-dasharray={field === "value" ? undefined : "5 5"}
                vector-effect="non-scaling-stroke"
              />
            </g>
          );
        })}
      </svg>
      {rows.map((r, i) => (
        <button
          key={r.day}
          class="sample"
          style={{ left: x(i) + "%", width: Math.min(14, 100 / (rows.length - 1)) + "%" }}
          aria-label={`${q.oura ? "Garmin " : ""}${formatDate(r.day)} ${display(q.metric, r.value)} vs ${q.oura ? "Oura " : ""}${formatDate(r.comparedDay)} ${display(q.metric, r.compared)}`}
          onPointerEnter={() => setIndex(i)}
          onPointerLeave={() => setIndex(null)}
          onFocus={() => setIndex(i)}
          onBlur={() => setIndex(null)}
          onClick={() => setIndex(i)}
        >
          {r.value != null && <i style={{ top: y(r.value) + "%" }} />}
          {r.compared != null && <i class="other" style={{ top: y(r.compared) + "%" }} />}
          {i % Math.ceil(rows.length / 7) === 0 && (
            <span>
              {rows.length === 7
                ? new Date(r.day + "T12:00").toLocaleDateString("en-US", { weekday: "short" })
                : +r.day.slice(-2)}
            </span>
          )}
        </button>
      ))}
      {selected && (
        <div class="reading" style={{ left: Math.max(18, Math.min(82, x(index!))) + "%" }}>
          <b>
            {formatDate(selected.day)} · {display(q.metric, selected.value)}
          </b>
          {q.oura ? labels[1] : formatDate(selected.comparedDay)} · {display(q.metric, selected.compared)}
        </div>
      )}
    </div>
  );
}

type Props = {
  q: Question;
  days: Day[];
  nights?: OuraNight[];
  pinned: boolean;
  toggle: () => void;
  unlock: () => void;
};

export function Answer({ q, days, nights, pinned, toggle, unlock }: Props) {
  const [table, setTable] = useState(false);
  const { metric, oura } = q;
  const [name, , , color] = metrics[metric];
  const icon: SymbolName = isSleep(metric)
    ? "sleep"
    : ["battery", "readiness", "stress", "hrv", "resting"].includes(metric)
      ? (metric as SymbolName)
      : "load";
  const day = days.at(-1)!;
  const rows = series(q, days, nights);
  const { summary, detail } = explain(q, rows);
  const labels = oura
    ? ["Garmin", "Oura"]
    : q.days === 1
      ? ["Selected day", "Day before"]
      : ["Last " + q.days + " days", "Prior " + q.days + " days"];
  const locked = oura && !nights;
  const ready = metric === "readiness" && q.days === 1 && !oura;
  return (
    <article class="answer" style={{ "--tone": color }}>
      <header>
        <span class="symbol">
          <Icon name={icon} size={19} />
        </span>
        <h3>{title(q)}</h3>
        <button class="pin" aria-pressed={pinned} aria-label={pinned ? "Unpin answer" : "Pin answer"} onClick={toggle}>
          <Icon name="pin" size={16} />
          <span>{pinned ? "Pinned" : "Pin"}</span>
        </button>
      </header>
      {locked ? (
        <div class="locked">
          <span>Oura comparisons are private.</span>
          <button onClick={unlock}>
            <Icon name="lock" /> Unlock Oura
          </button>
        </div>
      ) : (
        <div class="result">
          <div class="summary">
            <div class="figure">{summary}</div>
            <p>{detail}</p>
            {metric === "hrv" && !oura && day.hrv != null && day.baseline_low != null && day.baseline_upper != null && (
              <p>
                {display("hrv", day.hrv)} is{" "}
                {day.hrv < day.baseline_low ? "below" : day.hrv > day.baseline_upper ? "above" : "within"} your Garmin
                baseline of {day.baseline_low}–{day.baseline_upper} ms.
              </p>
            )}
            {oura && metric === "resting" && <p>Oura uses the lowest overnight HR. Garmin uses daily resting HR.</p>}
            <a href={details(metric, day.day)}>
              {name} details <Icon name="go" size={14} />
            </a>
          </div>
          <div class="proof">
            <div class="legend">
              <span>{labels[0]}</span>
              <span>{labels[1]}</span>
              {q.days > 1 && (
                <button onClick={() => setTable(!table)}>
                  <Icon name={table ? "hrv" : "table"} size={15} />
                  {table ? "Chart" : "Table"}
                </button>
              )}
            </div>
            {q.days === 1 || table ? (
              <div class="numbers">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>{labels[0]}</th>
                      {!oura && <th>Date</th>}
                      <th>{labels[1]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.day}>
                        <td>{formatDate(r.day)}</td>
                        <td>{display(metric, r.value)}</td>
                        {!oura && <td>{formatDate(r.comparedDay)}</td>}
                        <td>{display(metric, r.compared)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {ready && (
                  <p>
                    Sleep {display("sleep", day.sleep)} · HRV {display("hrv", day.hrv)} · Battery {day.battery ?? "—"}
                  </p>
                )}
              </div>
            ) : (
              <Chart q={q} rows={rows} labels={labels} />
            )}
          </div>
        </div>
      )}
    </article>
  );
}
