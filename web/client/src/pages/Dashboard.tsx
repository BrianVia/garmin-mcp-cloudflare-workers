import { useEffect, useRef, useState } from "preact/hooks";
import { useApi } from "../lib/hooks";
import { useQueryState } from "../lib/useQueryState";
import { formatDate, formatDistanceKm } from "../lib/format";
import {
  addDays,
  details,
  display,
  keyOf,
  localToday,
  metrics,
  parse,
  verdict,
  type Day,
  type Question,
} from "../lib/coach";
import { Icon, type SymbolName } from "../components/Icon";
import { Answer } from "../components/Answer";
import { Oura, type PrivateData } from "../components/Oura";
import { Wave } from "../components/Wave";
import { ActivityDetail } from "../components/ActivityDetail";
import { MetricCard } from "../components/MetricCard";
import { Sparkline } from "../components/Sparkline";

const storage = "tempo.pins.v1";
const initial = ["sleep this week", "HRV last 14 days"].map((s) => parse(s)!);
const comparisons = ["sleep", "HRV", "resting HR"].map((s) => parse(s + " Garmin vs Oura last 30 days")!);
const vitals = ["readiness", "battery", "sleep", "hrv", "resting", "stress", "load"] as const;
interface Data {
  days: Day[];
  age: { fitness_age: number; chronological_age: number } | null;
}
interface Activity {
  id: number;
  date: string;
  name: string;
  duration_min: number;
  distance_km: number;
}

function readPins(): Question[] {
  try {
    const stored = JSON.parse(localStorage.getItem(storage) || "[]");
    return stored.filter(
      (q: Question) =>
        Object.hasOwn(metrics, q.metric) &&
        Number.isInteger(q.days) &&
        q.days >= 1 &&
        q.days <= 30 &&
        typeof q.oura === "boolean",
    );
  } catch {
    return [];
  }
}

function DatePicker({ date, setDate }: { date: string; setDate: (value: string) => void }) {
  const today = localToday();
  const label = new Date(date + "T12:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  return (
    <div class="when">
      <button aria-label="Previous day" disabled={date <= "1970-01-01"} onClick={() => setDate(addDays(date, -1))}>
        <Icon name="prev" size={16} />
      </button>
      <label>
        <Icon name="date" size={16} />
        {label}
        <input
          type="date"
          aria-label="Choose date"
          value={date}
          max={today}
          min="1970-01-01"
          onChange={(e) => {
            if (e.currentTarget.value && e.currentTarget.validity.valid) setDate(e.currentTarget.value);
          }}
        />
      </label>
      <button aria-label="Next day" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}>
        <Icon name="next" size={16} />
      </button>
      {date !== today && <button onClick={() => setDate(today)}>Today</button>}
    </div>
  );
}

function Signals({ data }: { data: Data }) {
  const d = data.days.at(-1)!;
  const sub = {
    steps: d.daily_step_goal ? "Goal " + d.daily_step_goal.toLocaleString() : "",
    intensity: d.intensity_minutes_goal ? "Goal " + d.intensity_minutes_goal + " min" : "",
    calories: d.active_kilocalories == null ? "" : "Active " + d.active_kilocalories,
    hrv: [
      d.status?.toLowerCase(),
      d.baseline_low != null && d.baseline_upper != null ? `Baseline ${d.baseline_low}–${d.baseline_upper}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
    battery: `Wake ${d.at_wake ?? "—"} · +${d.charged ?? "—"} / −${d.drained ?? "—"}`,
    stress: [d.low_stress_seconds, d.medium_stress_seconds, d.high_stress_seconds]
      .map((s, i) => ["Low", "Mid", "High"][i] + " " + (s == null ? "—" : Math.round(s / 60) + "m"))
      .join(" · "),
    spo2: "",
    floors: "",
  };
  return (
    <section class="signals">
      <h2>Daily signals</h2>
      <div class="cards">
        {(Object.keys(sub) as (keyof typeof sub)[]).map((m) => (
          <MetricCard
            key={m}
            label={metrics[m][0]}
            color={metrics[m][3]}
            sub={sub[m]}
            value={display(m, d[m])}
            href={details(m, d.day)}
          >
            <Sparkline
              data={data.days
                .slice(-14)
                .map((day) => day[m])
                .filter((n) => n != null)}
              color={metrics[m][3]}
            />
          </MetricCard>
        ))}
        <MetricCard
          label="Fitness age"
          value={data.age?.fitness_age ?? "—"}
          color="var(--teal)"
          sub={data.age ? "Actual age " + data.age.chronological_age : ""}
          href="/training"
        />
      </div>
    </section>
  );
}

function Coach({
  data,
  oura,
  setDate,
  feed,
  setFeed,
}: {
  data: Data;
  oura: boolean;
  setDate: (day: string) => void;
  feed: Question[];
  setFeed: (feed: Question[]) => void;
}) {
  const d = data.days.at(-1)!;
  const { data: activities } = useApi<Activity[]>("/activities", { limit: "1", end: d.day });
  const last = activities?.[0];
  const [expanded, setExpanded] = useState(false);
  const [privateData, setPrivate] = useState<PrivateData | null>(null);
  const [showUnlock, setUnlock] = useState(oura);
  const [pins, setPins] = useState(readPins);

  const [onlyPins, setOnlyPins] = useState(!oura && !!pins.length);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(true);
  const [answerId, setAnswerId] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [prefix, phrase] = verdict(d);

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement) && input.current) {
        e.preventDefault();
        input.current.focus();
      }
    }
    function lock() {
      setPrivate(null);
    }
    window.addEventListener("keydown", shortcut);
    window.addEventListener("pagehide", lock);
    return () => {
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("pagehide", lock);
    };
  }, []);

  function toggle(q: Question, pinned: boolean) {
    const next = pinned ? pins.filter((p) => keyOf(p) !== keyOf(q)) : [q, ...pins];
    setPins(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  function ask(text: string) {
    const q = parse(text, feed[0]);
    if (!q) {
      setError(
        "Try sleep, HRV, readiness, battery, stress, steps or training load over 1–30 days. Use the date above for earlier dates.",
      );
      input.current?.focus();
      return;
    }
    setError("");
    if (input.current) input.current.value = "";
    setFeed([q, ...feed.filter((i) => keyOf(i) !== keyOf(q))]);
    setAnswerId((n) => n + 1);
    setUnlock(q.oura);
    setOnlyPins(false);
    setExpanded(false);
    results.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      const el = results.current;
      if (!el || document.activeElement !== el) return;
      if (innerHeight - el.getBoundingClientRect().top < 340)
        el.scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
    });
  }
  const prompts: [SymbolName, string][] = [
    ["run", d.readiness != null && d.readiness >= 75 ? "Can I run hard?" : "How’s recovery?"],
    ["hrv", d.hrv != null ? `Is ${d.hrv} ms HRV typical?` : "How’s my HRV?"],
    ["ring", "HRV vs Oura · 30 days"],
  ];
  const visible = oura && !privateData ? [] : onlyPins ? pins : feed;
  return (
    <>
      <section class={oura ? "intro ring-view" : "intro"}>
        <DatePicker date={d.day} setDate={setDate} />
        {oura ? (
          <h1>
            Garmin <em>vs Oura</em>
          </h1>
        ) : (
          <>
            <h1>
              {prefix} <em>{phrase}.</em>
            </h1>
            <div class="vitals">
              {vitals.map((m) => {
                const [label, unit, , color] = metrics[m];
                const n = d[m];
                return (
                  <a key={m} href={details(m, d.day)}>
                    <span>
                      <i style={{ color }}>
                        <Icon name={m} size={17} />
                      </i>
                      {m === "battery" ? (
                        <span class="battery-label">
                          <span>Body</span> Battery
                        </span>
                      ) : (
                        label
                      )}
                    </span>
                    <strong>
                      {m === "sleep" ? display(m, n) : n == null ? "—" : Math.round(n)}
                      {n != null && <small>{m === "readiness" ? "/100" : unit}</small>}
                    </strong>
                  </a>
                );
              })}
            </div>
            <div class="ask-area">
              <Wave />
              <form
                class="ask"
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(input.current!.value);
                }}
              >
                <Icon name="ask" size={30} />
                <input
                  ref={input}
                  placeholder="Ask your Garmin coach…"
                  aria-label="Ask coach"
                  maxLength={180}
                  onInput={() => setError("")}
                  autoComplete="off"
                />
                <kbd>/</kbd>
                <button aria-label="Ask coach">
                  <Icon name="up" size={24} />
                </button>
              </form>
              {error && <p role="alert">{error}</p>}
              <div class="prompts">
                {prompts.map(([icon, text]) => (
                  <button key={icon} onClick={() => ask(text)}>
                    <Icon name={icon} size={16} />
                    {text}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
      <div class="feed" ref={results} tabIndex={-1}>
        {!oura && (
          <div class="toolbar">
            <div>
              <button
                aria-pressed={!onlyPins}
                onClick={() => {
                  setOnlyPins(false);
                  setUnlock(false);
                }}
              >
                <Icon name="ask" />
                Coach feed
              </button>
              <button
                aria-pressed={onlyPins}
                onClick={() => {
                  setOnlyPins(true);
                  setUnlock(false);
                }}
              >
                <Icon name="pin" size={16} />
                Pinned <span>{pins.length}</span>
              </button>
            </div>
            {last && (
              <button class="last" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                <Icon name="run" size={17} />
                <b>{last.name}</b> · {last.distance_km > 0 && formatDistanceKm(last.distance_km) + " · "}
                {Math.round(last.duration_min)} min ·{" "}
                {last.date.slice(0, 10) === localToday() ? "Today" : formatDate(last.date.slice(0, 10))}
                <Icon name="next" size={14} />
              </button>
            )}
          </div>
        )}
        {!saved && <p role="alert">Storage unavailable. Pins will last only for this session.</p>}
        {expanded && last && (
          <div class="table-wrap">
            <ActivityDetail id={last.id} />
          </div>
        )}
        {(showUnlock || privateData) && <Oura day={d} data={privateData} change={setPrivate} />}
        {!oura && !visible.length && <div class="empty">Pin an answer in your coach feed to see it here each day.</div>}
        <div aria-live="polite">
          {visible.map((q, i) => {
            const pinned = pins.some((p) => keyOf(p) === keyOf(q));
            return (
              <Answer
                key={keyOf(q) + (i === 0 ? answerId : "")}
                q={q}
                days={data.days}
                nights={privateData?.nights}
                pinned={pinned}
                toggle={() => toggle(q, pinned)}
                unlock={() => {
                  setUnlock(true);
                  requestAnimationFrame(() => document.querySelector<HTMLInputElement>(".private input")?.focus());
                }}
              />
            );
          })}
        </div>
        {!oura && <Signals data={data} />}
        <footer>
          Garmin · {formatDate(d.day)} · Eastern time{" "}
          <a href="/docs" target="_blank" rel="noopener noreferrer">
            API docs <Icon name="go" size={13} />
          </a>
        </footer>
      </div>
    </>
  );
}

export function Dashboard({ oura = false }: { oura?: boolean }) {
  const today = localToday();
  const [date, setDate] = useQueryState("date", today);
  const [feed, setFeed] = useState(oura ? comparisons : initial);
  useEffect(() => {
    function rollOver() {
      if (!document.hidden && date === today && localToday() !== today) setDate(localToday());
    }
    document.addEventListener("visibilitychange", rollOver);
    return () => document.removeEventListener("visibilitychange", rollOver);
  }, [date, today, setDate]);
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date <= today &&
    date >= "1970-01-01" &&
    Number.isFinite(Date.parse(date)) &&
    addDays(date, 0) === date;
  const end = valid ? date : today;
  const { data, error } = useApi<Data>("/health/coach", { end });
  if (error)
    return (
      <div class="loading">
        Garmin data unavailable. <button onClick={() => location.reload()}>Retry</button>
      </div>
    );
  if (!data || data.days.at(-1)?.day !== end) return <div class="loading">Reading Garmin…</div>;
  return <Coach key={end} feed={feed} setFeed={setFeed} data={data} oura={oura} setDate={setDate} />;
}

export function Compare() {
  return <Dashboard oura />;
}
