import { useEffect, useRef, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { useDate } from "../components/DateControl";
import { Icon } from "../components/Icon";
import { useApi } from "../lib/hooks";
import { formatMinutes } from "../lib/format";
import { readings, type DashboardData } from "../lib/overview";

export function Oura() {
  const { day, controls } = useDate();
  const [bearer, setBearer] = useState("");
  const [message, setMessage] = useState("");
  const [night, setNight] = useState<OuraNight | null>(null);
  const field = useRef<HTMLInputElement>(null);

  function lock(reason = "") {
    setBearer("");
    setNight(null);
    setMessage(reason);
    if (field.current) field.current.value = "";
  }

  useEffect(() => {
    const leave = () => lock();
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);

  useEffect(() => {
    if (!bearer) return;
    const cancel = new AbortController();
    setNight(null);
    setMessage("Reading Oura…");
    async function load() {
      try {
        const res = await fetch("/api/oura?date=" + day, {
          headers: { Authorization: "Bearer " + bearer }, cache: "no-store", redirect: "error", signal: cancel.signal,
        });
        if (cancel.signal.aborted) return;
        if (res.status === 401) return lock("Bearer rejected. Use the Garmin MCP bearer.");
        if (!res.ok) throw new Error();
        const data: OuraNight | null = await res.json();
        if (cancel.signal.aborted) return;
        setNight(data);
        setMessage(data ? "Oura connected" : "No Oura record for this wake date.");
      } catch {
        if (!cancel.signal.aborted) lock("Oura unavailable. Garmin is still available.");
      }
    }
    load();
    return () => cancel.abort();
  }, [bearer, day]);

  return <main class="oura">
    <div class="toolbar"><h1>Garmin &amp; Oura</h1>{controls}</div>
    <section class="module unlock">
      <h2><Icon name="lock" />Private comparison</h2>
      <p>Use the Garmin MCP bearer on this trusted dashboard only. It also controls sync. Lock or leave this view to clear it from memory.</p>
      {!bearer ? <form autoComplete="off" onSubmit={e => {
        e.preventDefault();
        setBearer(field.current!.value.trim());
        field.current!.value = "";
      }}>
        <input required type="password" ref={field} autoComplete="off" aria-label="Garmin MCP bearer" placeholder="Garmin MCP bearer" />
        <button>Unlock Oura</button>
      </form> : <button onClick={() => lock()}>Lock Oura</button>}
      <p role="status">{message}</p>
    </section>
    <Comparison key={day} day={day} locked={!bearer} night={bearer && night?.day === day ? night : null} />
  </main>;
}

function Comparison({ day, locked, night }: { day: string; locked: boolean; night: OuraNight | null }) {
  const { data, loading } = useApi<DashboardData>("/health/dashboard", { date: day });
  const garmin = data && readings(data, day);
  const mins = (seconds?: number | null) => seconds == null ? null : Math.round(seconds / 60);
  const sleep = garmin?.sleep;
  const rows = [
    ["Sleep", sleep?.sleep_hours == null ? null : Math.round(sleep.sleep_hours * 60), mins(night?.seconds), "min"],
    ["Overnight HRV", garmin?.overnight, night?.hrv, "ms"],
    ["Resting HR", garmin?.daily?.resting_heart_rate, night?.resting, "bpm"],
    ["Deep", sleep?.deep_min, mins(night?.deep), "min"],
    ["Light", sleep?.light_min, mins(night?.light), "min"],
    ["REM", sleep?.rem_min, mins(night?.rem), "min"],
    ["Awake", sleep?.awake_min, mins(night?.awake), "min"],
  ] as const;
  return <>
    {night && <div class="cards">
      <div class="card"><span class="label">Oura readiness</span><b class="value">{night.readiness ?? "—"}</b></div>
      <div class="card"><span class="label">Sleep score</span><b class="value">{night.score ?? "—"}</b></div>
      <div class="card"><span class="label">Temperature deviation</span><b class="value">{night.temperature ?? "—"} °C</b></div>
    </div>}
    {!loading && !data && <p>Garmin comparison unavailable</p>}
    <div class="table-wrap">
      <table>
        <thead><tr><th>Wake date</th><th>Garmin</th><th>Oura</th><th>Oura − Garmin</th></tr></thead>
        <tbody>{rows.map(([label, g, o, unit]) => {
          const show = (n?: number | null) => n == null ? "—" : unit === "min" ? formatMinutes(n) : n + " " + unit;
          const delta = g == null || o == null ? null : Math.round((o - g) * 10) / 10;
          return <tr key={label}><td>{label}</td><td>{show(g)}</td><td>{locked ? <Icon name="lock" size={14} /> : show(o)}</td>
            <td>{delta == null ? "—" : (delta > 0 ? "+" : "") + delta + " " + unit}</td></tr>;
        })}</tbody>
      </table>
    </div>
    <p>Oura uses the longest sleep session and its lowest heart rate. Garmin reports daily resting HR.</p>
  </>;
}
