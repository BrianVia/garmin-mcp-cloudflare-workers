import { useState } from "preact/hooks";
import { useApi } from "../lib/hooks";
import { useQueryState } from "../lib/useQueryState";
import { formatDateFull, formatDate, formatDistanceKm } from "../lib/format";
import { Icon } from "../components/Icon";
import { Ridge } from "../components/Ridge";
import { Sparkline } from "../components/Sparkline";
import { Body } from "../components/Body";
import { Answer, useCoach } from "../components/Coach";
import { Detail, type Panel, type Activity } from "../components/Detail";
import { useWall } from "../lib/useWall";
import { usePrivate } from "../lib/usePrivate";
import { addDays, localToday, rulerEnd, display, metrics, verdict, type Day } from "../lib/coach";
import { bodyState, bodyAnswer, signals, systems, weeklySeries, type Region } from "../lib/body";

const vitals = [
  ["battery", "battery", "Energy"],
  ["sleep", "sleep", "Head"],
  ["hrv", "hrv", "Heart"],
  ["resting", "heart", "Heart"],
  ["stress", "stress", "Head"],
  ["load", "training", "Cardio"],
] as const;

function Ruler({ dates, day, pick }: { dates: Day[]; day: string; pick: (date: string) => void }) {
  function scrub(e: { currentTarget: HTMLDivElement; clientX: number; pointerId: number }) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const row = dates[Math.floor(((e.clientX - left) / width) * dates.length)];
    if (row && row.day !== day) pick(row.day);
  }
  return (
    <div
      class="ruler"
      aria-label="Scrub dates"
      onPointerDown={(e) => {
        if (!e.button) e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={scrub}
      onPointerUp={scrub}
    >
      {dates.map((row) => (
        <button
          key={row.day}
          onClick={(e) => {
            if (!e.detail) pick(row.day);
          }}
          aria-label={formatDateFull(row.day)}
          aria-pressed={row.day === day}
        >
          <span>{formatDateFull(row.day).slice(0, 3)}</span>
          {Number(row.day.slice(-2))}
        </button>
      ))}
    </div>
  );
}

export function Dashboard() {
  const [selected, setDate] = useQueryState("date");
  const today = localToday();
  const day =
    /^\d{4}-\d\d-\d\d$/.test(selected) &&
    selected >= "1970-01-01" &&
    selected <= today &&
    Number.isFinite(Date.parse(selected)) &&
    addDays(selected, 0) === selected
      ? selected
      : today;
  const [anchor, setAnchor] = useState(day);
  const end = rulerEnd(anchor, day, today);
  const { data, error } = useApi<{ days: Day[] }>("/health/coach", { end });
  const { data: activities } = useApi<Activity[]>("/activities", { end, start: addDays(end, -59), limit: "250" });
  const [panel, open] = useState<Panel>();
  const [month, setMonth] = useState(false);
  const coach = useCoach(() => setMonth(false));
  const q = coach.question;
  const devices = usePrivate(day, typeof q === "object" && q.oura ? q.days : 1);
  const { tonal, night, locked, tonalMessage, ouraMessage } = devices;
  function pick(date: string) {
    if (date > today || date < "1970-01-01") return false;
    setAnchor(rulerEnd(end, date, today));
    setDate(date === today ? "" : date);
    return true;
  }
  const wall = useWall(
    (step) => pick(addDays(day, step)),
    (step, target) => {
      if (panel) return;
      if (step < 0 && q) coach.show();
      else if (step > 0 && !month)
        open((target?.closest<HTMLElement>("[data-region]")?.dataset.region as Panel) || "Energy");
      else setMonth(step < 0);
    },
  );
  const days = data?.days.filter((row) => row.day <= day) ?? [];
  const d = days.at(-1);
  const week = days.slice(-7);
  const latest = activities?.filter(
    (a) =>
      a.date.slice(0, 10) <= day &&
      a.date.slice(0, 10) >= addDays(day, -29) &&
      /run|walk|hik|cycl|bik|swim|row|cardio|elliptical|stair|ski|aerobic/i.test(a.type),
  );
  const last = latest?.[0];
  const state = d && bodyState(days, night, tonal, locked);
  const highlights: Region[] =
    !q || !state
      ? []
      : typeof q === "string"
        ? bodyAnswer(q, state, tonal).regions
        : systems.filter((r) => signals[r].includes(q.metric));
  const [prefix, phrase] = d ? verdict(d) : [];
  const lastLift = tonal?.recent[0]?.at.slice(0, 10);
  const message =
    devices.error || (!locked && [tonalMessage, ouraMessage].filter((s) => s && !s.startsWith("Loading")).join(" · "));
  return (
    <>
      <div class="dates glass">
        <button aria-label="Previous day" disabled={day === "1970-01-01"} onClick={() => pick(addDays(day, -1))}>
          <Icon name="back" size={17} />
        </button>
        <label>
          <Icon name="date" size={17} />
          {day === today
            ? "Today, " + formatDate(day)
            : day.slice(0, 4) === today.slice(0, 4)
              ? formatDateFull(day)
              : day}
          <input
            aria-label="Choose date"
            type="date"
            value={day}
            max={today}
            min="1970-01-01"
            onChange={(e) => {
              if (e.currentTarget.validity.valid && e.currentTarget.value) pick(e.currentTarget.value);
            }}
          />
        </label>
        <button aria-label="Next day" disabled={day === today} onClick={() => pick(addDays(day, 1))}>
          <Icon name="next" size={17} />
        </button>
        {day !== today && (
          <button class="return" onClick={() => pick(today)}>
            Today
          </button>
        )}
      </div>
      <button class="oura glass" onClick={() => (locked ? open("Unlock") : devices.lock())}>
        <Icon name="lock" size={15} />
        {locked ? "Oura & Tonal" : "Lock"}
      </button>
      <div ref={wall} class="window glass">
        {message && <div role="alert">{message}</div>}
        {d && state && data ? (
          <>
            {month ? (
              <section class="month">
                <div class="tools">
                  <h2>30 days of readiness</h2>
                  <button onClick={() => setMonth(false)}>Day</button>
                </div>
                <div>
                  {days.slice(-30).map((row) => (
                    <button
                      aria-pressed={row.day === day}
                      onClick={() => {
                        pick(row.day);
                        setMonth(false);
                      }}
                    >
                      {formatDate(row.day)}
                      <strong>{row.readiness ?? "—"}</strong>
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <div class="stage">
                {q ? (
                  <Answer
                    key={JSON.stringify(q)}
                    coach={coach}
                    days={days}
                    state={state}
                    devices={devices}
                    open={open}
                  />
                ) : (
                  <section class="brief">
                    <button class="gaze verdict" onClick={() => open("Energy")}>
                      <span class="heading">
                        Training readiness <Icon name="next" size={15} />
                      </span>
                      <span class="score">
                        {d.readiness ?? "—"}
                        <small>/ 100</small>
                      </span>
                      <span class="phrase">
                        {prefix} <em>{phrase}.</em>
                      </span>
                    </button>
                    <Ridge week={week.map((r) => ({ day: r.day, value: r.readiness }))} pick={pick} />
                    {last && (
                      <button class="recent gaze" onClick={() => open("Cardio")}>
                        <span class="runner">
                          <Icon name="activity" size={24} />
                        </span>
                        <span>
                          <small>
                            {formatDate(last.date.slice(0, 10))} · {formatDistanceKm(last.distance_km)}
                          </small>
                          {last.name || last.type}
                        </span>
                        <Icon name="next" size={15} />
                      </button>
                    )}
                  </section>
                )}
                <section class="map">
                  <div
                    style={{ "--glow": Math.max(0, state.aura ?? 0) / 100 }}
                    class={"figures " + state.status.Energy + (highlights.includes("Energy") ? " energized" : "")}
                  >
                    <Body status={state.status} tonal={tonal} highlights={highlights} open={open} />
                  </div>
                  <div class="legend">
                    {["Ready", "Steady", "Recover"].map((s) => (
                      <span>
                        <i class={s} />
                        {s}
                      </span>
                    ))}
                  </div>
                  <button class="muscle-link" onClick={() => open("Muscles")}>
                    {tonalMessage || (day === today ? "Muscles now" : "Current muscles only")}
                    {lastLift && " · Last lift " + formatDate(lastLift)} <Icon name="next" size={13} />
                  </button>
                </section>
                <section class="vitals">
                  {vitals.map(([m, icon, region]) => {
                    const values = weeklySeries(days, m);
                    return (
                      <button
                        class="vital gaze"
                        data-region={region}
                        style={{ "--tone": metrics[m][3] }}
                        onClick={() => open(region)}
                      >
                        <span>
                          <Icon name={icon} size={17} />
                          {m === "load" ? "7-day load" : metrics[m][0]}
                        </span>
                        <strong>{display(m, m === "load" ? state.load : d[m])}</strong>
                        {values.every((v) => v != null) && <Sparkline data={values} color="var(--tone)" />}
                      </button>
                    );
                  })}
                </section>
              </div>
            )}
            <div class="timeline">
              <button onClick={() => setMonth(!month)}>
                <Icon name="date" size={16} />
                {month ? "Day" : "30 days"}
              </button>
              <Ruler dates={data.days.slice(-14)} day={day} pick={pick} />
            </div>
          </>
        ) : (
          <div class="loading" role="status">
            {error ? "Garmin data unavailable" : "Loading Garmin…"}
          </div>
        )}
        {coach.bar}
      </div>
      {panel && state && (
        <Detail
          panel={panel}
          days={days}
          state={state}
          devices={devices}
          activities={latest}
          close={() => open(undefined)}
          open={open}
        />
      )}
    </>
  );
}
