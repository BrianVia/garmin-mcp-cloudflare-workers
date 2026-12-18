import { useEffect, useRef, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { dateKey, duration, type Day } from "../lib/river";
import { useApi } from "../lib/hooks";
import { Icon } from "../components/Icon";

export function Oura() {
  const today = dateKey(Date.now());
  const [date, setDate] = useState(today);
  const [night, setNight] = useState<OuraNight | null>(null);
  const [notice, setNotice] = useState("");
  const [bearer, unlock] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const garmin = useApi<Day[]>("/health/river").data?.find((d) => d.date === date);
  function lock() {
    unlock("");
    setNight(null);
    setNotice("");
    if (field.current) field.current.value = "";
  }
  useEffect(() => {
    window.addEventListener("pagehide", lock);
    return () => window.removeEventListener("pagehide", lock);
  }, []);
  useEffect(() => {
    if (!bearer) return;
    const controller = new AbortController();
    setNotice("Reading Oura…");
    fetch("/api/oura?date=" + date, {
      headers: { Authorization: "Bearer " + bearer },
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (controller.signal.aborted) return;
        if (res.status === 401) {
          lock();
          setNotice("Bearer not accepted. Check your Garmin MCP bearer.");
          return;
        }
        if (!res.ok) throw new Error();
        const data: OuraNight | null = await res.json();
        if (controller.signal.aborted) return;
        setNight(data);
        setNotice(data ? "" : "No Oura night recorded for this date.");
      })
      .catch(() => {
        if (!controller.signal.aborted) setNotice("Oura is unavailable. Garmin readings are still here.");
      });
    return () => controller.abort();
  }, [bearer, date]);

  return (
    <main class="oura">
      <div class="micro">Overnight comparison</div>
      <h1>Garmin &amp; Oura</h1>
      <label>
        Wake date{" "}
        <input
          type="date"
          max={today}
          value={date}
          onChange={(e) => {
            if (e.currentTarget.value) {
              setNight(null);
              setDate(e.currentTarget.value);
            }
          }}
        />
      </label>
      {bearer ? (
        <button onClick={lock}>
          <Icon name="lock" size={15} /> Lock Oura
        </button>
      ) : (
        <form
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            unlock(field.current!.value.trim());
            field.current!.value = "";
          }}
        >
          <label>
            Garmin MCP bearer <input required type="password" ref={field} autoComplete="off" />
          </label>
          <button class="primary">
            <Icon name="lock" size={15} /> Unlock Oura
          </button>
          <p>Kept in memory on this page only. Lock or leave to clear it.</p>
        </form>
      )}
      <p role="status">{notice}</p>
      <table>
        <thead>
          <tr>
            <th>Metric</th>
            <th>Garmin</th>
            <th>Oura</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Sleep", duration(garmin?.sleep), duration(night?.seconds)],
            ["HRV · ms", garmin?.hrv, night?.hrv],
            ["Resting HR · bpm", garmin?.heart, night?.resting],
            ["Readiness", garmin?.readiness, night?.readiness],
            ["Deep", duration(garmin?.deep), duration(night?.deep)],
            ["Light", duration(garmin?.light), duration(night?.light)],
            ["REM", duration(garmin?.rem), duration(night?.rem)],
            ["Awake", duration(garmin?.awake), duration(night?.awake)],
            ["Sleep score", null, night?.score],
            ["Temperature deviation · °C", null, night?.temperature],
          ].map(([key, g, o]) => (
            <tr>
              <td>{key}</td>
              <td>{g ?? "—"}</td>
              <td>{bearer ? (o ?? "—") : "Locked"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Garmin reports daily resting HR and training readiness. Oura reports the lowest heart rate during the longest
        overnight session and its own readiness score.
      </p>
    </main>
  );
}
