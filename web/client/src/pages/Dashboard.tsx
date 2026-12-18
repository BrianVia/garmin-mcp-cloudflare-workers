import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { useApi } from "../lib/hooks";
import { useQueryState } from "../lib/useQueryState";
import { formatDate, formatDistanceKm, formatMinutes } from "../lib/format";
import { change, greeting, offset, readings, type DashboardData, type Reading, type Signal } from "../lib/brief";
import { Icon, Nav, Sheet } from "../components/Nav";
import { Stages, Trace } from "../components/Trace";
import { InteractiveChart } from "../components/InteractiveChart";
import { ActivityDetail } from "../components/ActivityDetail";
import { Oura } from "../components/Oura";
import { NightDetail } from "./Sleep";
import { DayDrilldown } from "./StressBodyBattery";
import { HeartDay } from "./HeartRate";
import { Training } from "./Training";
import type { Activity } from "./Activities";

const chapters = ["Brief", "Sleep", "HRV", "Heart", "Energy", "Training", "Activity"];
const metrics = [
  ["energy", "Body Battery", "energy", 4, "#94e8d3", ""],
  ["sleepMin", "Sleep", "sleep", 1, "#b5afff", ""],
  ["variability", "HRV", "hrv", 2, "#90caff", "ms"],
  ["heart", "Resting HR", "heart", 3, "#ff958e", "bpm"],
  ["stress", "Stress", "stress", 4, "#ffd695", ""],
  ["load", "Training load", "load", 5, "#ffab72", "7d"],
] as const;

type Detail = "Sleep" | "Heart" | "Energy" | "Training" | "Activity" | "HRV" | "Oura";

function jump(index: number) {
  const scene = document.getElementById("scene-" + index);
  scene?.focus({ preventScroll: true });
  scene?.scrollIntoView();
}

function Index() {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) {
        setCurrent(Number(e.target.id.slice(6)));
        e.target.classList.add("entered");
      }
    }, { rootMargin: "-35% 0px -35% 0px" });
    document.querySelectorAll(".scene").forEach(s => observer.observe(s));
    return () => observer.disconnect();
  }, []);
  return <nav class="index" aria-label="Chapters">
    {chapters.map((title, i) => <button key={title} aria-label={title}
      aria-current={i === current ? "step" : undefined} onClick={() => jump(i)}>
      <span>{title}</span><b>0{i + 1}</b><i />
    </button>)}
  </nav>;
}

function Scene({ index, color, title, accent, copy, explore, children }: {
  index: number; color: string; title: string; accent: string; copy: ComponentChildren;
  explore: () => void; children: ComponentChildren;
}) {
  return <section class="scene chapter" tabIndex={-1} id={"scene-" + index} style={{ "--accent": color }}>
    <div class="intro">
      <div class="kicker">0{index + 1} &nbsp; / &nbsp; {chapters[index]}</div>
      <h2>{title} <em>{accent}</em></h2>
      <p>{copy}</p>
      <button class="explore" onClick={explore}>Explore {chapters[index]} <Icon name="more" /></button>
    </div>
    <div class="visual">{children}</div>
  </section>;
}

function Summary({ days, stress }: { days: Reading[]; stress: (show: boolean) => void }) {
  const selected = days.at(-1)!;
  return <div class="signals">
    {metrics.map(([key, label, icon, index, color, unit]) => {
      const value = selected[key];
      return <button key={key} style={{ "--accent": color }} onClick={() => { stress(key === "stress"); jump(index); }}
        title={label + " · 14-day trend"}>
        <span><Icon name={icon} /> {label}</span>
        <strong>{value == null ? "—" : key === "sleepMin" ? formatMinutes(value) : value}
          {value != null && unit && <small>{unit}</small>}</strong>
        <Trace days={days} signal={key} mini />
      </button>;
    })}
  </div>;
}

function Details({ detail, day, activity, days }: { detail: Detail; day: Reading; activity?: Activity; days: Reading[] }) {
  const date = day.day;
  switch (detail) {
    case "Oura": return <Oura date={date} sleep={day.sleep?.sleep_time_seconds} hrv={day.variability} resting={day.heart} />;
    case "Sleep": return <><NightDetail date={date} /><a href={"/sleep?date=" + date}>Sleep history ↗</a></>;
    case "Heart": return <><HeartDay date={date} /><a href={"/heart-rate?date=" + date}>Heart rate history ↗</a></>;
    case "Energy": return <>
      {day.battery && <p>Peak {day.battery.highest ?? "—"} · Low {day.battery.lowest ?? "—"} · Charged {day.battery.charged ?? "—"} · Drained {day.battery.drained ?? "—"}</p>}
      <DayDrilldown date={date} /><a href={"/stress?date=" + date}>Stress & Body Battery history ↗</a></>;
    case "Training": return <Training end={date} />;
    case "Activity": return <>{activity && <h2>{activity.name}</h2>}{activity && <ActivityDetail id={activity.id} />}<a href="/activities">All activities ↗</a></>;
    case "HRV": return <>
      <h2>Overnight <em>HRV</em></h2>
      <p><span style="color:#9fd4ff">{day.variability ?? "—"} ms overnight</span> · <span style="color:#ffbc88">{day.hrv?.weekly_avg ?? "—"} ms weekly average</span></p>
      <p>Garmin baseline {day.hrv?.baseline_low ?? "—"}–{day.hrv?.baseline_upper ?? "—"} ms · {day.hrv?.status?.toLowerCase() ?? "No status"}</p>
      {days.every(d => d.hrv?.weekly_avg != null && d.variability != null) &&
        <InteractiveChart height={155} showFill={false} series={[
          { label: "Overnight", color: "#9fd4ff", unit: " ms", points: days.map((d,i) => ({ x: i / 13, value: d.variability!, label: formatDate(d.day) })) },
          { label: "Seven-day average", color: "#ffbc88", unit: " ms", points: days.map((d,i) => ({ x: i / 13, value: d.hrv!.weekly_avg, label: formatDate(d.day) })) },
        ]} />}
      <a href="/trends?metric=hrv&compare=hrv_weekly">Compare overnight and weekly HRV ↗</a>
    </>;
  }
}

function Movement({ day, data }: { day: Reading; data: DashboardData }) {
  const d = day.daily;
  const intensity = d && (d.moderate_intensity_minutes != null || d.vigorous_intensity_minutes != null)
    ? (d.moderate_intensity_minutes ?? 0) + (d.vigorous_intensity_minutes ?? 0) : null;
  const stats = [
    ["Steps", d?.total_steps?.toLocaleString(), "steps", d?.daily_step_goal && "Goal " + d.daily_step_goal.toLocaleString()],
    ["Intensity", formatMinutes(intensity), "active_minutes", d?.intensity_minutes_goal && "Goal " + d.intensity_minutes_goal + "m"],
    ["Calories", d?.total_kilocalories?.toLocaleString(), "calories", d?.active_kilocalories != null && d.active_kilocalories + " active"],
    ["Floors", d?.floors_ascended?.toFixed(), "floors"],
    ["SpO₂", d?.average_spo2 == null ? "—" : d.average_spo2.toFixed(1) + "%", "spo2"],
    ["Fitness age", data.fitness_age?.fitness_age, "", data.fitness_age && "Actual " + data.fitness_age.chronological_age],
  ] as const;
  return <div class="movement">{stats.map(([label,value,key,sub]) =>
    <a key={label} href={key ? "/trends?metric=" + key : "/training"}>
      <span>{label} ↗</span><strong>{value ?? "—"}</strong><small>{sub || ""}</small>
    </a>)}</div>;
}

function Report({ date, today, select, detail, show }: {
  date: string; today: string; select: (day: string) => void;
  detail: Detail | null; show: (view: Detail | null) => void;
}) {
  const [stress, setStress] = useState(false);
  const { data, loading } = useApi<DashboardData>("/health/dashboard", { end: date });
  const { data: activities } = useApi<Activity[]>("/activities", { limit: "1", end: date });
  // Preserve the chapter scroll position while switching dates.
  if (loading) return <div style={{ minHeight: chapters.length * 100 + "svh" }}><div class="loading" role="status">Reading Garmin…</div></div>;
  if (!data) return <div class="loading">Garmin is unavailable. <button onClick={() => location.reload()}>Retry</button></div>;
  const days = Array.from({ length: 14 }, (_, i) => readings(data, offset(date, i - 13)));
  const day = days.at(-1)!;
  const prior = days.at(-2)!;
  const score = day.training?.score;
  const delta = change(score, prior.training?.score);
  const activity = activities?.[0];
  const activityDay = activity?.date?.slice(0, 10);
  const earlier = data.daily.at(-1)?.calendar_date;
  const hrv = day.variability, weekly = day.hrv?.weekly_avg;
  const pct = hrv != null && weekly ? Math.round(100 * (hrv - weekly) / weekly) : null;
  const wake = day.battery?.at_wake ?? day.daily?.body_battery_at_wake;
  const trend = (signal: Signal, unit?: string) => <Trace days={days} signal={signal} unit={unit} />;
  return <main>
    <Index />
    <section class="scene cover" id="scene-0" tabIndex={-1}>
      <div class="orbit" />
      <div class="byline">
        <div class="kicker"><i /> Morning brief</div>
        <h1>{greeting(score)}<br /><em>Brian.</em></h1>
        {score != null ? <button class="summary" onClick={() => show("Training")}>
          Training readiness is <b>{score}/100</b>{delta && ", " + delta}. <Icon name="more" />
        </button> : <p>Readiness hasn’t synced for {formatDate(date)}.
          {earlier && earlier < date && <button onClick={() => select(earlier)}>See {formatDate(earlier)}</button>}
          {date !== today && <button onClick={() => select(today)}>Today</button>}</p>}
      </div>
      <Summary days={days} stress={setStress} />
      <footer>
        <button class="scroll" onClick={() => jump(1)}><i><Icon name="down" /></i> Scroll to explore</button>
        <button class="last" onClick={() => show("Activity")}>
          <span>Last activity</span><Icon name="run" /> {activity?.name || activity?.type || "All activities"}
          {activityDay && activityDay !== date && <span>· {formatDate(activityDay)}</span>}
          {activity?.distance_km ? <span>· {formatDistanceKm(activity.distance_km)}</span> : null}
          {activity?.duration_min ? <span>· {formatMinutes(Math.round(activity.duration_min))}</span> : null}
          <Icon name="more" />
        </button>
      </footer>
    </section>
    <Scene index={1} color="#c1b6ff" title={day.sleepMin == null ? "Awaiting" : "You slept"}
      accent={day.sleepMin == null ? "sleep data." : formatMinutes(day.sleepMin) + "."} explore={() => show("Sleep")}
      copy={day.sleep ? <>You spent {formatMinutes(day.sleep.deep_min)} in deep sleep and {formatMinutes(day.sleep.rem_min)} in REM.</> : "There’s no sleep record for this date."}>
      <Stages day={day} />
    </Scene>
    <Scene index={2} color="#9fd4ff" title={pct ? "HRV is" : "Overnight HRV"}
      accent={pct ? (pct > 0 ? "up " : "down ") + Math.abs(pct) + "%." : hrv == null ? "pending." : hrv + " ms."}
      copy={hrv == null ? "No overnight reading for this date." : <>You averaged {hrv} ms overnight.{weekly != null && ` Your seven-day average is ${weekly} ms.`}</>}
      explore={() => show("HRV")}>{trend("variability", " ms")}</Scene>
    <Scene index={3} color="#ffa198" title="Resting heart rate" accent={day.heart == null ? "pending." : day.heart + " bpm."}
      copy={day.heart != null && prior.heart != null ? `Yesterday’s resting rate was ${prior.heart} bpm.` : "Resting heart rate across the last two weeks."}
      explore={() => show("Heart")}>{trend("heart", " bpm")}</Scene>
    <Scene index={4} color={stress ? "#ffd695" : "#98e9cf"} title={stress ? "Average stress" : "Body Battery"}
      accent={(stress ? day.stress : day.energy) == null ? "pending." : (stress ? day.stress : day.energy) + "/100."}
      copy={<>{wake != null && `You woke at ${wake}. `}{day.stress != null ? `Your average stress was ${day.stress}/100.` : "No stress reading yet."}</>}
      explore={() => show("Energy")}>
      <button class="swap" onClick={() => setStress(!stress)}>Show {stress ? "Body Battery" : "stress"} ↔</button>
      {trend(stress ? "stress" : "energy")}
    </Scene>
    <Scene index={5} color="#ffb178" title="Training load" accent={day.load == null ? "pending." : day.load + "."}
      copy={<>Seven days of recorded activity load.{score != null && ` Training readiness is ${score}/100.`}</>}
      explore={() => show("Training")}>{trend("load")}</Scene>
    <Scene index={6} color="#ffcd99" title={day.steps == null ? "Awaiting" : "You logged"}
      accent={day.steps == null ? "movement." : day.steps.toLocaleString() + " steps."}
      copy={activity && activityDay ? `Last activity on ${formatDate(activityDay)} · ${activity.name} · ${formatMinutes(activity.duration_min)}` : "No activities recorded."}
      explore={() => show("Activity")}><Movement day={day} data={data} /></Scene>
    {detail && <Sheet title={detail === "Oura" ? "Device comparison" : detail + "  /  " + formatDate(date)} close={() => show(null)}>
      <Details days={days} detail={detail} day={day} activity={activity} />
    </Sheet>}
  </main>;
}

export function Dashboard() {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [value, select] = useQueryState("date", today);
  const [detail, show] = useState<Detail | null>(null);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) && value <= today && Number.isFinite(Date.parse(value)) && offset(value, 0) === value ? value : today;
  const label = new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  return <>
    <Nav compare={() => show("Oura")}>
      <div class="date">
        <button aria-label="Previous day" onClick={() => select(offset(date, -1))}><Icon name="back" /></button>
        <label><Icon name="calendar" /><span>{label}</span>
          <input type="date" aria-label="Briefing date" value={date} max={today}
            onClick={e => e.currentTarget.showPicker?.()}
            onChange={e => { if (e.currentTarget.value && e.currentTarget.validity.valid) select(e.currentTarget.value); }} />
        </label>
        <button aria-label="Next day" disabled={date >= today} onClick={() => select(offset(date, 1))}><Icon name="forward" /></button>
      </div>
    </Nav>
    <Report key={date} date={date} today={today} select={select} detail={detail} show={show} />
  </>;
}
