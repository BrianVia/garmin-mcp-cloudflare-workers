import { useEffect, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { formatDateFull, formatMinutes } from "../lib/format";
import { SleepBar } from "./SleepBar";

interface Props {
  date: string;
  sleep?: number;
  hrv?: number;
  resting?: number;
}

const duration = (seconds: number | null) => seconds == null ? "—" : formatMinutes(Math.round(seconds / 60));

export function Oura({ date, sleep, hrv, resting }: Props) {
  const [bearer, setBearer] = useState("");
  const [editing, setEditing] = useState(false);
  const [night, setNight] = useState<OuraNight | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!bearer) return;
    const controller = new AbortController();
    setNight(null);
    setMessage("Reading Oura…");
    fetch(`/api/oura?date=${encodeURIComponent(date)}`, {
      headers: { Authorization: `Bearer ${bearer}` },
      signal: controller.signal, redirect: "error", mode: "same-origin", cache: "no-store",
    }).then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      const data: OuraNight | null = await res.json();
      if (controller.signal.aborted) return;
      setNight(data);
      setMessage(data ? "" : "No Oura records for this date.");
    }).catch((err) => {
      if (controller.signal.aborted) return;
      setNight(null);
      setBearer("");
      setMessage(err.message === "401" ? "Garmin bearer not accepted." : "Oura unavailable. Try again later.");
    });
    return () => controller.abort();
  }, [date, bearer]);

  return (
    <section class="panel comparison">
      <div class="row-between">
        <div>
          <h2>Garmin <span>×</span> Oura</h2>
          <p role="status">{message || (bearer ? formatDateFull(date) : "Oura is private. Unlock to compare the same night.")}</p>
        </div>
        {bearer ? (
          <button onClick={() => { setBearer(""); setNight(null); setMessage(""); }}>Lock Oura</button>
        ) : (
          <button onClick={() => setEditing(!editing)} aria-expanded={editing}>{editing ? "Cancel" : "Unlock Oura"}</button>
        )}
      </div>
      {editing && (
        <form onSubmit={(e) => {
          e.preventDefault();
          setBearer(e.currentTarget.querySelector("input")!.value.trim());
          setEditing(false);
        }}>
          <label>Garmin MCP bearer
            <input type="password" autoFocus autoComplete="off" required pattern=".*\S.*" />
          </label>
          <button>Compare</button>
          <p>Kept in memory until you lock Oura or leave this overview.</p>
        </form>
      )}
      {bearer && night?.day === date && (
        <div class="comparison-grid">
          <table>
            <thead><tr><th>Metric</th><th>Garmin</th><th>Oura</th></tr></thead>
            <tbody>
              <tr><td>Sleep</td><td>{sleep == null ? "—" : formatMinutes(Math.round(sleep * 60))}</td><td>{duration(night.seconds)}</td></tr>
              <tr><td>HRV · ms</td><td>{hrv ?? "—"}</td><td>{night.hrv ?? "—"}</td></tr>
              <tr><td>Resting HR · bpm</td><td>{resting ?? "—"}</td><td>{night.resting ?? "—"}</td></tr>
            </tbody>
          </table>
          <div>
            <div class="oura-stats">
              <div>Readiness<strong>{night.readiness ?? "—"}</strong></div>
              <div>Sleep score<strong>{night.score ?? "—"}</strong></div>
              <div>Temp. deviation<strong>{night.temperature == null ? "—" : `${night.temperature > 0 ? "+" : ""}${night.temperature}°C`}</strong></div>
            </div>
            <SleepBar deep={(night.deep ?? 0) / 60} light={(night.light ?? 0) / 60} rem={(night.rem ?? 0) / 60} awake={(night.awake ?? 0) / 60} />
            <p>Deep {duration(night.deep)} · Light {duration(night.light)} · REM {duration(night.rem)} · Awake {duration(night.awake)}</p>
          </div>
          <p>Oura uses the longest overnight sleep and its lowest heart rate. Garmin reports daily resting heart rate.</p>
        </div>
      )}
    </section>
  );
}
