import { useEffect, useRef, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import { display, metrics, type Day } from "../lib/coach";
import { formatDate } from "../lib/format";
import { Icon } from "./Icon";

export type PrivateData = {
  nights: OuraNight[];
  brief?: {
    date: string;
    load: { activity_count: number };
    freshness: { stale: boolean };
    sleep: { pending: boolean };
  };
};

export function Oura({
  day,
  data,
  change,
}: {
  day: Day;
  data: PrivateData | null;
  change: (value: PrivateData | null) => void;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController>();
  useEffect(() => {
    function clear() {
      request.current?.abort();
      if (input.current) input.current.value = "";
    }
    window.addEventListener("pagehide", clear);
    return () => {
      clear();
      window.removeEventListener("pagehide", clear);
    };
  }, []);
  async function load() {
    const field = input.current!;
    const token = field.value.trim().replace(/^Bearer\s+/i, "");
    if (!token || busy) return;
    field.value = "";
    setBusy(true);
    setMessage("");
    const controller = new AbortController();
    request.current = controller;
    const options: RequestInit = {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
      redirect: "error",
      mode: "same-origin",
      signal: controller.signal,
    };
    try {
      const response = await fetch("/api/oura?date=" + day.day + "&days=30", options);
      if (response.status === 401) return setMessage("Access denied. Check your Garmin bearer.");
      if (!response.ok) throw new Error();
      const nights = await response.json();
      if (!Array.isArray(nights)) throw new Error();
      const brief = await fetch("/brief", options)
        .then((r) => (r.ok ? (r.json() as Promise<PrivateData["brief"]>) : undefined))
        .catch(() => undefined);
      if (!controller.signal.aborted) change({ nights, brief });
    } catch {
      setMessage("Oura is unavailable. Garmin data is still available.");
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return (
      <section class="private">
        <div class="symbol">
          <Icon name="lock" size={22} />
        </div>
        <div>
          <h2>Unlock Oura</h2>
          <p>
            Use your Garmin MCP bearer on this trusted dashboard only. It also controls sync. Nothing private is saved
            to this device.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load();
            }}
            autoComplete="off"
          >
            <input
              ref={input}
              aria-label="Garmin MCP bearer"
              placeholder="Garmin MCP bearer"
              type="password"
              autoComplete="off"
              required
            />
            <button disabled={busy}>{busy ? "Checking…" : "Unlock"}</button>
          </form>
          {message && <p role="alert">{message}</p>}
          <table>
            <thead>
              <tr>
                <th>{formatDate(day.day)}</th>
                <th>Garmin</th>
                <th>Oura</th>
              </tr>
            </thead>
            <tbody>
              {(["sleep", "hrv", "resting"] as const).map((m) => (
                <tr key={m}>
                  <td>{metrics[m][0]}</td>
                  <td>{display(m, day[m])}</td>
                  <td>
                    <Icon name="lock" size={14} /> Locked
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  const night = data.nights.find((n) => n.day === day.day);
  return (
    <section class="private">
      <div class="symbol">
        <Icon name="ring" size={22} />
      </div>
      <div>
        <button class="relock" onClick={() => change(null)}>
          <Icon name="lock" size={15} />
          Lock
        </button>
        <h2>Oura · {formatDate(day.day)}</h2>
        {!night ? (
          <p>No Oura night for this date. Charts use available matched nights.</p>
        ) : (
          <>
            <p>
              Sleep score {night.score ?? "—"} · Readiness {night.readiness ?? "—"} · Temperature change{" "}
              {night.temperature ?? "—"} °C
            </p>
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>Garmin</th>
                  <th>Oura</th>
                </tr>
              </thead>
              <tbody>
                {(["sleep", "deep", "rem", "hrv", "resting"] as const).map((m) => {
                  const v = night[m === "sleep" ? "seconds" : m];
                  return (
                    <tr key={m}>
                      <td>{metrics[m][0]}</td>
                      <td>{display(m, day[m])}</td>
                      <td>{display(m, v == null || m === "hrv" || m === "resting" ? v : v / 60)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p>Oura resting HR is the lowest overnight value.</p>
          </>
        )}
        {data.brief?.date === day.day && (
          <p>
            Garmin brief · {data.brief.load.activity_count ?? 0} activities in 14 days
            {data.brief.freshness.stale && " · Sync overdue"}
            {data.brief.sleep.pending && " · Sleep pending"}
          </p>
        )}
      </div>
    </section>
  );
}
