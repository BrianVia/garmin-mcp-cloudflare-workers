import { useEffect, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { useDay } from "../components/Day";
import { useApi } from "../lib/hooks";
import { display, readings, type DashboardData } from "../lib/signals";

function duration(seconds: number | null | undefined) {
  return display(seconds == null ? null : seconds / 3600, "h");
}

export function Oura() {
  const { date, picker } = useDay();
  const { data, error } = useApi<DashboardData>("/health/dashboard", { end: date });
  const [bearer, setBearer] = useState("");
  const [result, setResult] = useState<{date: string; night?: OuraNight | null; message?: string}>();
  const night = result?.date === date && bearer ? result.night : null;
  const garmin = data && !error ? readings(data, date).current : null;
  function lock() {
    setBearer("");
    setResult(undefined);
  }
  useEffect(() => {
    window.addEventListener("pagehide", lock);
    return () => window.removeEventListener("pagehide", lock);
  }, []);
  useEffect(() => {
    if (!bearer) return;
    const controller = new AbortController();
    setResult(undefined);
    fetch("/api/oura?date=" + date, {
      headers: { Authorization: "Bearer " + bearer }, cache: "no-store",
      redirect: "error", signal: controller.signal,
    }).then(async res => {
      if (controller.signal.aborted) return;
      if (res.status === 401) {
        setBearer("");
        setResult({ date, message: "Bearer not accepted. Check the Garmin MCP bearer and try again." });
        return;
      }
      if (!res.ok) throw new Error();
      const night: OuraNight | null = await res.json();
      if (!controller.signal.aborted) setResult({ date, night, message: night ? "" : "No Oura night for this date." });
    }).catch(() => {
      if (!controller.signal.aborted) {
        setBearer("");
        setResult({ date, message: "Oura is unavailable. Garmin readings are still shown." });
      }
    });
    return () => controller.abort();
  }, [date, bearer]);

  const comparisons = [
    ["Sleep", display(garmin?.sleepHours ?? null, "h"), duration(night?.seconds)],
    ["Overnight HRV", display(garmin?.variability ?? null, "ms"), display(night?.hrv ?? null, "ms")],
    ["Resting HR", display(garmin?.heart ?? null, "bpm"), display(night?.resting ?? null, "bpm")],
  ];
  return (
    <main class="comparison">
      <div class="page-header">
        <div class="eyebrow">Overnight comparison</div>
        <h1>Garmin &amp; Oura</h1>
        {picker}
      </div>
      <div class="compare-grid">
        <section>
          <div class="compare-row"><span>Wake date</span><span>Garmin</span><span>Oura</span></div>
          {comparisons.map(([name, watch, ring]) => (
            <div class="compare-row" key={name}><span>{name}</span><strong>{watch}</strong>
              <strong>{bearer ? ring : "Locked"}</strong></div>
          ))}
          <p>Oura uses the longest overnight sleep and its lowest heart rate. Garmin reports daily resting heart rate.</p>
          {error && <p role="alert">Garmin readings unavailable</p>}
        </section>
        <section class="private">
          {bearer ? <>
            <div class="row-between"><h2>Oura</h2><button onClick={lock}>Lock</button></div>
            {night && <>
              <dl>
                {[
                  ["Readiness", display(night.readiness)], ["Sleep score", display(night.score)],
                  ["Temperature change", night.temperature == null ? "—" : night.temperature + " °C"],
                  ["Deep", duration(night.deep)], ["Light", duration(night.light)],
                  ["REM", duration(night.rem)], ["Awake", duration(night.awake)],
                ].map(([label, value]) => <div class="row-between" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>
            </>}
          </> : (
            <form autoComplete="off" onSubmit={e => {
              e.preventDefault();
              const input = e.currentTarget.querySelector("input")!;
              setBearer(input.value.trim().replace(/^Bearer\s+/i, ""));
              input.value = "";
            }}>
              <h2>Unlock Oura</h2>
              <p>Use the Garmin MCP bearer only on this trusted dashboard. It also controls sync. Lock or leave this page to clear it from memory.</p>
              <label>Garmin MCP bearer<input type="password" autoComplete="off" required /></label>
              <button type="submit">Compare readings →</button>
            </form>
          )}
          <div role="status">{result?.date === date ? result.message : bearer ? "Reading Oura…" : ""}</div>
        </section>
      </div>
    </main>
  );
}
