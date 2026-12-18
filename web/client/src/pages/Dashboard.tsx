import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useApi } from "../lib/hooks";
import { formatDateFull, formatDistanceKm } from "../lib/format";
import {
  dateKey,
  day,
  duration,
  historySeries,
  lanes,
  measure,
  type Activity,
  type Day,
  type Lane,
} from "../lib/river";
import { Current } from "../components/Current";
import { Icon } from "../components/Icon";
import { Timeline } from "../components/Timeline";
import { ActivityDetail } from "../components/ActivityDetail";

function plain(value?: string | null) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ").toLowerCase() : "";
}

function Details({
  selected,
  row,
  date,
  close,
}: {
  selected: Lane | Activity;
  row?: Day;
  date: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  const key = typeof selected === "string" ? selected : null;
  return (
    <dialog
      ref={dialog}
      aria-label={key ? lanes[key].name : "Activity"}
      onClose={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <article>
        <button class="dismiss" onClick={close} aria-label="Close">
          <Icon name="close" />
        </button>
        {typeof selected !== "string" ? (
          <>
            <span class="micro">{formatDateFull(selected.date.slice(0, 10))}</span>
            <h2>{selected.name}</h2>
            <ActivityDetail id={selected.id} />
          </>
        ) : (
          <>
            <span class="micro">{formatDateFull(date)}</span>
            <h2>{lanes[selected].name}</h2>
            <h3 style={{ color: lanes[selected].color }}>
              {measure(selected, row?.[selected])} {lanes[selected].unit}
            </h3>
            {row && (
              <p>
                {
                  {
                    battery:
                      "Peak " +
                      (row.peak ?? "—") +
                      " · Wake " +
                      (row.wake ?? "—") +
                      " · Charged +" +
                      (row.charged ?? "—") +
                      " · Drained −" +
                      (row.drained ?? "—"),
                    sleep:
                      "Deep " +
                      duration(row.deep) +
                      " · Light " +
                      duration(row.light) +
                      " · REM " +
                      duration(row.rem) +
                      " · Awake " +
                      duration(row.awake),
                    hrv: row.status
                      ? plain(row.status) + " · Baseline " + row.baseline_low + "–" + row.baseline_upper + " ms"
                      : "No overnight HRV status",
                    heart:
                      "The headline shows resting heart rate. Zoom to a day to see individual heart rate readings.",
                    stress: "Average stress for the day, on Garmin’s 0–100 scale.",
                    load: "Sum of recorded activity loads over seven days, including this date.",
                  }[selected]
                }
              </p>
            )}
            <a
              class="primary"
              href={
                lanes[selected].path +
                (["battery", "sleep", "heart", "stress"].includes(selected) ? "?date=" + date : "")
              }
            >
              View full history <Icon name="arrow" />
            </a>
          </>
        )}
      </article>
    </dialog>
  );
}

export function Dashboard() {
  const [now] = useState(Date.now);
  const [end, setEnd] = useState(now);
  const [selected, inspect] = useState<Lane | Activity | null>(null);
  const days = useApi<Day[]>("/health/river");
  const activities = useApi<Activity[]>("/activities", { start: dateKey(now - 1832 * day), limit: "10000" });
  const { daily, dates } = useMemo(
    () => historySeries(days.data ?? [], activities.data ?? [], now),
    [days.data, activities.data],
  );
  if (days.error || activities.error)
    return (
      <div class="loading">
        Garmin unavailable. <button onClick={() => location.reload()}>Retry</button>
      </div>
    );
  if (!days.data || !activities.data) return <div class="loading">Reading Garmin</div>;
  const date = dateKey(end);
  const row = dates.get(date);
  const latest = activities.data.find((a) => a.date.slice(0, 10) <= date);
  return (
    <main class="dashboard">
      <div class="overview">
        <Current />
        <a href="/training" class="readiness">
          <h1 class="micro">
            Training readiness <Icon name="arrow" size={13} />
          </h1>
          <div class="score">
            <strong>{row?.readiness ?? "—"}</strong>
            <small>/ 100</small>
            <div class="status">
              <b>{row?.level ? plain(row.level) : "Awaiting data"}</b>
              <span>
                {row?.feedback ? plain(row.feedback) : formatDateFull(date)}
                {row?.recovery != null && " · " + row.recovery + "h recovery"}
              </span>
            </div>
          </div>
        </a>
        {latest && (
          <button class="latest" onClick={() => inspect(latest)}>
            <div class="micro">
              Last activity <Icon name="arrow" size={13} />
            </div>
            <div class="workout">
              <div class="activity-icon">
                <Icon name={latest.type.includes("run") ? "run" : "walk"} size={25} />
              </div>
              <div>
                <b>
                  {plain(latest.type)}{" "}
                  <span>
                    {latest.date.slice(0, 10) === dateKey(now) ? "Today" : formatDateFull(latest.date.slice(0, 10))}
                  </span>
                </b>
                <span>
                  {formatDistanceKm(latest.distance_km)} · {Math.round(latest.duration_min)} min
                  {latest.avg_hr != null && " · " + latest.avg_hr + " bpm"}
                </span>
              </div>
            </div>
          </button>
        )}
      </div>
      <Timeline {...{ now, end, setEnd, daily, dates, activities: activities.data, inspect }} />
      <section class="more">
        <h2>Daily details</h2>
        <span>{formatDateFull(date)}</span>
        {row ? (
          <dl>
            {[
              ["Steps", row.steps?.toLocaleString(), row.goal ? "Goal " + row.goal.toLocaleString() : "", "steps"],
              [
                "Calories",
                row.calories?.toLocaleString(),
                row.active == null ? "" : row.active + " active",
                "calories",
              ],
              [
                "Intensity",
                row.intensity == null ? null : row.intensity + " min",
                row.target ? "Goal " + row.target : "",
                "active_minutes",
              ],
              ["Floors", row.floors?.toFixed(0), "", "floors"],
              ["SpO₂", row.oxygen == null ? null : row.oxygen + "%", "", "spo2"],
              ["Fitness age", row.fitness?.toFixed(1), row.age ? "Actual " + row.age : "", ""],
            ].map(([name, value, sub, k]) => (
              <div>
                <dt>
                  <a href={k ? "/trends?metric=" + k : "/training"}>
                    {name} <Icon name="arrow" size={12} />
                  </a>
                </dt>
                <dd>
                  {value ?? "—"} <small>{sub}</small>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>No Garmin record for this date.</p>
        )}
        <a href="/docs" data-native>
          API documentation ↗
        </a>
      </section>
      {selected && <Details selected={selected} row={row} date={date} close={() => inspect(null)} />}
    </main>
  );
}
