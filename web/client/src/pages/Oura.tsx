import { useEffect, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { useQueryState } from "../lib/useQueryState";
import { useApi } from "../lib/hooks";
import type { Day } from "../lib/bloom";
import { Icon } from "../components/Icon";
import { DateControl, duration, today, validDay } from "../components/DateControl";

function Comparison({ night, day }: { night: OuraNight; day?: Day }) {
  const pairs = [
    ["Sleep", duration(day?.sleep ?? null), duration(night.seconds)],
    ["Overnight HRV", day?.hrv, night.hrv, "ms"],
    ["Resting HR", day?.resting, night.resting, "bpm"],
    ["Deep sleep", duration(day?.deep ?? null), duration(night.deep)],
    ["REM sleep", duration(day?.rem ?? null), duration(night.rem)],
  ];
  return <>
    <dl>
      <div><dt>Oura readiness</dt><dd>{night.readiness ?? "—"}</dd></div>
      <div><dt>Sleep score</dt><dd>{night.score ?? "—"}</dd></div>
      <div><dt>Temperature change</dt><dd>{night.temperature != null ? night.temperature + " °C" : "—"}</dd></div>
    </dl>
    <table>
      <thead><tr><th>Metric</th><th>Garmin</th><th>Oura</th></tr></thead>
      <tbody>{pairs.map(([label, garmin, oura, unit]) => <tr>
        <td>{label}</td>
        {[garmin, oura].map(n => <td>{n == null ? "—" : n + (unit ? " " + unit : "")}</td>)}
      </tr>)}</tbody>
    </table>
    <p>Oura uses the longest overnight sleep and its lowest heart rate. Garmin reports a daily resting rate.</p>
  </>;
}

export function Oura() {
  const [query, setQuery] = useQueryState("date");
  const date = validDay(query) ? query : today();
  const { data } = useApi<Day[]>("/health/portraits", { end: date });
  const day = data?.find(d => d.date === date);
  const [bearer, setBearer] = useState("");
  const [night, setNight] = useState<OuraNight | null>(null);
  const [status, setStatus] = useState("");
  function lock(message = "") {
    setBearer("");
    setNight(null);
    setStatus(message);
  }
  useEffect(() => {
    const clear = () => lock();
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);
  useEffect(() => {
    if (!bearer) return;
    const request = new AbortController();
    setNight(null);
    setStatus("Loading night…");
    fetch("/api/oura?date=" + date, {
      headers: { Authorization: "Bearer " + bearer }, cache: "no-store",
      redirect: "error", signal: request.signal,
    }).then(async response => {
      if (request.signal.aborted) return;
      if (response.status === 401) return lock("Access denied. Check your Garmin MCP bearer.");
      if (!response.ok) throw new Error();
      const result: OuraNight | null = await response.json();
      if (request.signal.aborted) return;
      setNight(result);
      setStatus(result ? "" : "No Oura night for this date.");
    }).catch(() => {
      if (!request.signal.aborted) lock("Oura is unavailable. Try again later.");
    });
    return () => request.abort();
  }, [bearer, date]);
  return <main class="oura">
    <div class="row-between">
      <DateControl date={date} change={setQuery} />
      {bearer && <button class="action" onClick={() => lock()}><Icon name="lock" /> Lock</button>}
    </div>
    <h1>Garmin <em>&amp; Oura</em></h1>
    {!bearer && <form autoComplete="off" onSubmit={e => {
      e.preventDefault();
      const input = e.currentTarget.querySelector("input")!;
      setBearer(input.value.trim());
      input.value = "";
    }}>
      <h2>Compare your night</h2>
      <p>See sleep, HRV and resting heart rate side by side. Your Garmin MCP bearer also controls sync. Use it only on your trusted dashboard.</p>
      <label>Garmin MCP bearer<input type="password" required autoComplete="off" placeholder="Enter bearer" /></label>
      <button class="action"><Icon name="lock" size={16} />Unlock Oura</button>
      <p>Kept in memory until you lock or leave this view.</p>
    </form>}
    <div role="status">{status}</div>
    {bearer && night?.day === date && <Comparison night={night} day={day} />}
    <a href={"/?date=" + date}>← Back to your portrait</a>
  </main>;
}
