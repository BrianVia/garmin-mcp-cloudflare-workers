import { useEffect, useRef, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { useApi } from "../lib/hooks";
import { useQueryState } from "../lib/useQueryState";
import { readings, todayET, validDay, type DashboardData } from "../lib/flight";
import { formatMinutes } from "../lib/format";
import { Heading } from "../components/Heading";
import { Icon } from "../components/Icon";
import { MetricCard } from "../components/MetricCard";
import { SleepBar } from "../components/SleepBar";

export function Oura() {
  const [chosen, setDate] = useQueryState("date", todayET());
  const date = validDay(chosen) ? chosen : todayET();
  const { data, error } = useApi<DashboardData>("/health/dashboard", { end: date });
  const { day, sleep, hrv, training } = readings(data, date);
  const input = useRef<HTMLInputElement>(null);
  const [bearer, setBearer] = useState("");
  const [result, setResult] = useState<OuraNight | null>();
  const [message, setMessage] = useState("");

  function lock() {
    if (input.current) input.current.value = "";
    setBearer("");
    setResult(undefined);
    setMessage("");
  }
  useEffect(() => {
    window.addEventListener("pagehide", lock);
    return () => window.removeEventListener("pagehide", lock);
  }, []);
  useEffect(() => {
    if (!bearer) return;
    const controller = new AbortController();
    setResult(undefined);
    setMessage("Reading Oura…");
    async function read() {
      try {
        const response = await fetch("/api/oura?date=" + date, {
          headers: { Authorization: "Bearer " + bearer },
          signal: controller.signal, cache: "no-store", redirect: "error",
        });
        if (controller.signal.aborted) return;
        if (!response.ok) {
          lock();
          setMessage(response.status === 401 ? "Bearer rejected. Check your Garmin MCP bearer." : "Oura unavailable. Try again later.");
          return;
        }
        const night: OuraNight | null = await response.json();
        if (controller.signal.aborted) return;
        setResult(night);
        setMessage(night ? "" : "No Oura night for this wake date.");
      } catch {
        if (controller.signal.aborted) return;
        lock();
        setMessage("Oura unavailable. Try again later.");
      }
    }
    read();
    return () => controller.abort();
  }, [date, bearer]);
  const night = result?.day === date && bearer ? result : null;
  const rows = [
    ["Sleep", sleep?.sleep_hours == null ? null : Math.round(sleep.sleep_hours*60), night?.seconds == null ? null : Math.round(night.seconds/60), "min"],
    ["Overnight HRV", hrv?.last_night, night?.hrv, "ms"],
    ["Resting HR", day?.resting_heart_rate, night?.resting, "bpm"],
    ["Readiness", training?.score, night?.readiness, "pts"],
  ] as const;
  return <main class="cockpit compare">
    <Heading date={date} setDate={setDate} />
    <div class="page-header">
      <div class="eyebrow">MFD 07 / Wake date</div>
      <h1>Garmin × Oura</h1>
    </div>
    <section class="unlock">
      {bearer ? <button onClick={lock}><Icon name="lock" />Lock Oura</button> :
        <form autoComplete="off" onSubmit={e => {
          e.preventDefault();
          const field = input.current!;
          setBearer(field.value.trim());
          field.value = "";
        }}>
          <label for="bearer"><Icon name="lock" />Oura locked</label>
          <input type="password" id="bearer" ref={input} placeholder="Garmin MCP bearer" required autoComplete="off" />
          <button>Unlock Oura</button>
        </form>}
      <p>Use only on the trusted dashboard. This bearer also controls sync. It stays in memory until you lock or leave this page.</p>
      <div role="status">{message} {error && "Garmin unavailable."}</div>
    </section>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Metric</th><th>Garmin</th><th>Oura</th><th>Oura − Garmin</th></tr></thead>
        <tbody>{rows.map(([name,g,o,unit]) => {
          const format = (value?: number | null) => value == null ? "—" :
            unit === "min" ? formatMinutes(value) : value + " " + unit;
          return <tr>
            <td>{name}</td><td>{format(g)}</td><td>{format(o)}</td>
            <td>{g != null && o != null ? (o > g ? "+" : "") + (o-g) + " " + unit : "—"}</td>
          </tr>;
        })}</tbody>
      </table>
      <p>Oura uses the longest main sleep and its lowest heart rate. Garmin reports daily resting HR. Each device scores readiness differently.</p>
    </div>
    {night && <div class="cards">
      <MetricCard label="Oura sleep score" value={night.score ?? "—"} />
      <MetricCard label="Deep" value={night.deep == null ? "—" : formatMinutes(Math.round(night.deep/60))} />
      <MetricCard label="REM" value={night.rem == null ? "—" : formatMinutes(Math.round(night.rem/60))} />
      <MetricCard label="Temp deviation" value={night.temperature ?? "—"} unit="°C" />
      <div class="stages"><SleepBar deep={Math.round((night.deep ?? 0)/60)} light={Math.round((night.light ?? 0)/60)} rem={Math.round((night.rem ?? 0)/60)} awake={Math.round((night.awake ?? 0)/60)} /></div>
    </div>}
  </main>;
}
