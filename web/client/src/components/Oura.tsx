import { useEffect, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { formatMinutes } from "../lib/format";
import { Icon } from "./Icon";

export function Oura({ day, sleep, hrv, resting }: {
  day: string; sleep?: number; hrv?: number; resting?: number;
}) {
  const [bearer, setBearer] = useState("");
  const [night, setNight] = useState<OuraNight | null>(null);
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!bearer) return;
    const controller = new AbortController();
    setStatus("Reading Oura…");
    fetch(`/api/oura?date=${day}`, {
      headers: { Authorization: `Bearer ${bearer}` }, signal: controller.signal,
      cache: "no-store", redirect: "error",
    }).then(async res => {
      if (res.status === 401) {
        if (!controller.signal.aborted) {
          setBearer("");
          setStatus("Garmin did not accept that bearer.");
        }
        return;
      }
      if (!res.ok) throw new Error();
      const data: OuraNight | null = await res.json();
      if (!controller.signal.aborted) {
        setNight(data);
        setStatus(data ? "" : "No Oura night for this wake date.");
      }
    }).catch(() => {
      if (!controller.signal.aborted) {
        setBearer("");
        setStatus("Oura is unavailable. Try again later.");
      }
    });
    return () => controller.abort();
  }, [bearer, day]);
  const time = (seconds?: number | null) => seconds == null ? "—" : formatMinutes(Math.round(seconds / 60));
  return <>
    <div class="pairs">
      <div><span>Overnight</span><strong>Garmin</strong><strong>Oura</strong></div>
      {[
        ["Sleep", sleep == null ? "—" : formatMinutes(Math.round(sleep * 60)), time(night?.seconds)],
        ["HRV (ms)", hrv, night?.hrv],
        ["Resting HR (bpm)", resting, night?.resting],
      ].map(([label, garmin, oura]) =>
        <div key={label}><span>{label}</span><strong>{garmin ?? "—"}</strong>
          <strong>{bearer ? oura ?? "—" : <Icon name="lock" size={16} />}</strong></div>
      )}
    </div>
    <p>Oura uses the lowest heart rate during the longest sleep. Garmin reports daily resting heart rate.</p>
    {night && <div class="pairs">
      <div>Oura readiness<strong>{night.readiness ?? "—"}</strong></div>
      <div>Sleep score<strong>{night.score ?? "—"}</strong></div>
      <div>Temperature change<strong>{night.temperature == null ? "—" : `${night.temperature} °C`}</strong></div>
      <div>Deep · Light · REM · Awake<strong>{[night.deep, night.light, night.rem, night.awake].map(time).join(" · ")}</strong></div>
    </div>}
    <p role="status">{status}</p>
    {bearer ? <button class="primary" onClick={() => { setBearer(""); setNight(null); setStatus(""); }}>Lock Oura</button>
      : <form autoComplete="off" onSubmit={e => {
          e.preventDefault();
          const input = e.currentTarget.querySelector("input")!;
          setBearer(input.value.trim());
          input.value = "";
        }}>
          <label>Garmin MCP bearer<input type="password" required pattern=".*\S.*" autoComplete="off" /></label>
          <button class="primary">Unlock Oura</button>
          <p>Only enter this on your trusted dashboard. The bearer also controls sync. Closing this window clears it from memory.</p>
        </form>}
  </>;
}
