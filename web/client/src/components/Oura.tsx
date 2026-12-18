import { useEffect, useRef, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { formatMinutes, formatDateFull } from "../lib/format";

export function Oura({ date, sleep, hrv, resting }: {
  date: string; sleep?: number; hrv?: number; resting?: number;
}) {
  const [night, setNight] = useState<OuraNight | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const bearer = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController>();
  useEffect(() => {
    const lock = () => {
      request.current?.abort();
      if (bearer.current) bearer.current.value = "";
      setNight(null);
    };
    window.addEventListener("pagehide", lock);
    return () => { window.removeEventListener("pagehide", lock); request.current?.abort(); };
  }, []);

  async function unlock(input: HTMLInputElement) {
    const token = input.value.trim();
    input.value = "";
    if (!token) return;
    setBusy(true);
    setMessage("");
    request.current = new AbortController();
    try {
      const res = await fetch("/api/oura?date=" + date, {
        headers: { Authorization: "Bearer " + token }, cache: "no-store", redirect: "error",
        signal: request.current.signal,
      });
      if (res.status === 401) return setMessage("Bearer rejected. Check your Garmin MCP bearer.");
      if (!res.ok) throw new Error();
      const data: OuraNight | null = await res.json();
      if (!data) return setMessage("No Oura data for this date. Try another day.");
      if (data.day !== date) throw new Error();
      setNight(data);
    } catch {
      setMessage("Oura is unavailable. Your Garmin brief is still available.");
    } finally {
      setBusy(false);
    }
  }

  const duration = (s?: number | null) => s == null ? "—" : formatMinutes(Math.round(s / 60));
  return <div class="oura">
    <h2>Garmin <em>& Oura</em></h2>
    <p>{formatDateFull(date)} · {night ? "Unlocked until you close this view" : "Oura locked"}</p>
    <table>
      <thead><tr><th>Metric</th><th>Garmin</th><th>Oura</th></tr></thead>
      <tbody>
        <tr><td>Sleep</td><td>{duration(sleep)}</td><td>{duration(night?.seconds)}</td></tr>
        <tr><td>HRV · ms</td><td>{hrv ?? "—"}</td><td>{night?.hrv ?? "—"}</td></tr>
        <tr><td>Resting HR · bpm</td><td>{resting ?? "—"}</td><td>{night?.resting ?? "—"}</td></tr>
      </tbody>
    </table>
    {night ? <>
      <p>Oura reports its lowest overnight heart rate. Garmin reports daily resting HR.</p>
      <p>Readiness {night.readiness ?? "—"} · Sleep score {night.score ?? "—"} · Temperature change {night.temperature ?? "—"} °C</p>
      <p>Deep {duration(night.deep)} · Light {duration(night.light)} · REM {duration(night.rem)} · Awake {duration(night.awake)}</p>
      <button onClick={() => setNight(null)}>Lock Oura</button>
    </> : <form autoComplete="off" onSubmit={e => {
      e.preventDefault();
      if (bearer.current) void unlock(bearer.current);
    }}>
      <p>Enter your Garmin MCP bearer to compare this night. It’s used for one request and never saved.</p>
      <input ref={bearer} type="password" required autoComplete="off" placeholder="Garmin MCP bearer" aria-label="Garmin MCP bearer" />
      <button disabled={busy}>{busy ? "Checking…" : "Unlock Oura"}</button>
      <p role="status">{message}</p>
    </form>}
  </div>;
}
