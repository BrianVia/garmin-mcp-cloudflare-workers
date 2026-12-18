import { useEffect, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { useQueryState } from "../lib/useQueryState";
import { useApi } from "../lib/hooks";
import { todayET, validDate, value, type WallData } from "../wall/data";
import { Icon } from "../wall/Icon";

export function Oura() {
  const today = todayET();
  const [date, choose] = useQueryState("date", today);
  const day = validDate(date, today);
  const { data } = useApi<WallData>("/health/wall", { date: day });
  const garmin = data?.days.find(d => d.day === day);
  const [token, setToken] = useState("");
  const [night, setNight] = useState<OuraNight | null>(null);
  const [message, setMessage] = useState("");
  function lock() {
    setToken("");
    setNight(null);
    setMessage("");
  }
  useEffect(() => {
    window.addEventListener("pagehide", lock);
    return () => window.removeEventListener("pagehide", lock);
  }, []);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setNight(null);
    setMessage("Reading Oura…");
    async function load() {
      try {
        const response = await fetch("/api/oura?date=" + day, {
          headers: { Authorization: "Bearer " + token }, cache: "no-store", redirect: "error", signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setToken("");
          setMessage("Bearer rejected. Check your Garmin MCP bearer.");
          return;
        }
        if (!response.ok) throw new Error();
        const result: OuraNight | null = await response.json();
        if (controller.signal.aborted) return;
        setNight(result);
        setMessage(result ? "" : "No Oura night recorded for this date.");
      } catch {
        if (!controller.signal.aborted) setMessage("Oura unavailable. Try another date or lock and retry.");
      }
    }
    load();
    return () => controller.abort();
  }, [day, token]);
  const n = token && night?.day === day ? night : null;
  const rows = [
    ["Sleep", value(garmin?.sleep, "sleep"), value(n?.seconds, "sleep")],
    ["HRV (ms)", value(garmin?.hrv), value(n?.hrv)],
    ["Resting HR (bpm)", value(garmin?.resting), value(n?.resting)],
    ["Deep sleep", value(garmin?.deep, "sleep"), value(n?.deep, "sleep")],
    ["REM sleep", value(garmin?.rem, "sleep"), value(n?.rem, "sleep")],
  ];
  return <main class="oura">
    <header><div><a href={"/?date=" + day}>← Overview</a><h1>Garmin × Oura</h1></div>
      <input type="date" aria-label="Wake date" min="1900-01-01" max={today} value={day}
        onChange={e => choose(validDate(e.currentTarget.value, today))}/>
    </header>
    <section class="panel">
      {token ? <button onClick={lock}><Icon name="lock" size={14}/> Lock Oura</button> :
        <form autoComplete="off" onSubmit={e => {
          e.preventDefault();
          const input = e.currentTarget.querySelector("input")!;
          setToken(input.value.trim());
          input.value = "";
        }}>
          <label for="bearer">Unlock Oura with your Garmin MCP bearer</label>
          <p>This bearer also controls Garmin sync. Use only on the trusted dashboard. Leaving this page clears it from memory.</p>
          <input id="bearer" type="password" required autoComplete="off" placeholder="Garmin MCP bearer"/>
          <button>Unlock</button>
        </form>}
      <p role="status">{message}</p>
    </section>
    <table>
      <thead><tr><th>Night</th><th>Garmin</th><th>Oura</th></tr></thead>
      <tbody>{rows.map(([label, g, o]) => <tr><td>{label}</td><td>{g}</td><td>{token ? o : <Icon name="lock" size={14}/>}</td></tr>)}</tbody>
    </table>
    <p>Dates refer to the morning you woke up. Oura uses the longest overnight sleep and its lowest heart rate. Garmin reports daily resting heart rate.</p>
    {n && <section class="panel">
      <h2>Oura</h2>
      {[["Readiness", value(n.readiness)], ["Sleep score", value(n.score)], ["Light sleep", value(n.light, "sleep")],
        ["Awake", value(n.awake, "sleep")], ["Temperature deviation", n.temperature == null ? "—" : n.temperature + " °C"]]
        .map(([label, text]) => <div class="stat"><span>{label}</span><b>{text}</b></div>)}
    </section>}
  </main>;
}
