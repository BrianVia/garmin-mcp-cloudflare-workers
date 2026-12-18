import { useEffect, useRef, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import type { DashboardData } from "./Dashboard";
import { useApi } from "../lib/hooks";
import { useWindow, useQueryState } from "../lib/useQueryState";
import { formatMinutes } from "../lib/format";

function minutes(seconds?: number | null) {
  return seconds == null ? undefined : formatMinutes(Math.round(seconds / 60));
}

export function Oura() {
  const { end } = useWindow();
  const [metric] = useQueryState("metric");
  const { data } = useApi<DashboardData>("/health/dashboard", { end });
  const [token, setToken] = useState("");
  const [night, setNight] = useState<OuraNight | null>();
  const [error, setError] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const sleep = data?.sleep.find((d) => d.calendar_date === end);
  const hrv = data?.hrv.find((d) => d.calendar_date === end);
  const daily = data?.daily.find((d) => d.calendar_date === end);
  const oura = token && night?.day === end ? night : undefined;
  function lock() {
    setToken("");
    setNight(undefined);
    setError("");
  }
  useEffect(() => {
    window.addEventListener("pagehide", lock);
    return () => window.removeEventListener("pagehide", lock);
  }, []);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setNight(undefined);
    setError("");
    fetch("/api/oura?date=" + end, {
      headers: { Authorization: "Bearer " + token },
      signal: controller.signal,
      redirect: "error",
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const row = (await res.json()) as OuraNight | null;
        if (!controller.signal.aborted) setNight(row);
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        setToken("");
        setError(
          e.message === "401"
            ? "Bearer rejected. Check your Garmin credential."
            : "Oura unavailable. Try again later.",
        );
      });
    return () => controller.abort();
  }, [token, end]);
  return (
    <div class="oura">
      <div class="page-header">
        <div class="eyebrow">Private channel</div>
        <h1>Garmin × Oura</h1>
      </div>
      {token ? (
        <div class="unlock">
          <button onClick={lock}>Lock Oura</button>
          <span role="status">
            {oura
              ? "Connected · wake date " + end
              : night === null
                ? "No Oura sleep recorded for this day."
                : "Reading Oura…"}
          </span>
        </div>
      ) : (
        <form
          class="unlock"
          onSubmit={(e) => {
            e.preventDefault();
            const value = field.current!.value.trim();
            field.current!.value = "";
            setToken(value);
          }}
        >
          <label for="bearer">Unlock with your Garmin MCP bearer</label>
          <input
            ref={field}
            id="bearer"
            type="password"
            required
            autocomplete="off"
            placeholder="Garmin MCP bearer"
          />
          <button>Unlock Oura</button>
          <p>
            Use only on a trusted dashboard. This key also controls sync. Lock or leave this view to clear it from
            memory.
          </p>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Signal</th>
              <th>Garmin</th>
              <th>Oura</th>
            </tr>
          </thead>
          <tbody>
            {[
              [
                "Sleep",
                sleep?.sleep_hours == null ? null : minutes(sleep.sleep_hours * 3600),
                minutes(oura?.seconds),
                "sleep",
              ],
              ["HRV · ms", hrv?.last_night ?? hrv?.last_night_avg, oura?.hrv, "hrv"],
              ["Resting HR · bpm", daily?.resting_heart_rate, oura?.resting, "rhr"],
              ["Readiness", data?.training.find((d) => d.calendar_date === end)?.score, oura?.readiness],
              ["Deep · min", sleep?.deep_min, oura?.deep == null ? null : Math.round(oura.deep / 60)],
              ["Light · min", sleep?.light_min, oura?.light == null ? null : Math.round(oura.light / 60)],
              ["REM · min", sleep?.rem_min, oura?.rem == null ? null : Math.round(oura.rem / 60)],
              ["Awake · min", sleep?.awake_min, oura?.awake == null ? null : Math.round(oura.awake / 60)],
            ].map(([label, g, o, id]) => (
              <tr class={metric === id ? "highlight" : ""}>
                <td>{label}</td>
                <td>{g ?? "—"}</td>
                <td>{o ?? (token ? "—" : "Locked")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {oura && (
        <p>
          Oura sleep score {oura.score ?? "—"} / 100 · Temperature deviation {oura.temperature ?? "—"} °C
        </p>
      )}
      <p>
        Oura uses the longest sleep and its lowest heart rate. Garmin reports daily resting HR. The two readiness
        scores use different methods.
      </p>
    </div>
  );
}
