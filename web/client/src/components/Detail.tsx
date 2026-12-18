import { useLayoutEffect, useRef } from "preact/hooks";
import { type Region, signals, type System, type bodyState, weeklySeries, muscles } from "../lib/body";
import { type Day, details, display, metrics, localToday } from "../lib/coach";
import { formatDate, formatDateFull, formatDistanceKm, formatMinutes } from "../lib/format";
import type { PrivateData } from "../lib/usePrivate";
import { Icon } from "./Icon";
import { Sparkline } from "./Sparkline";

export interface Activity {
  id: number;
  name: string;
  date: string;
  duration_min: number;
  distance_km: number;
  type: string;
}

export type Panel = Region | "Unlock" | "Muscles";
type Props = {
  panel: Panel;
  days: Day[];
  state: ReturnType<typeof bodyState>;
  devices: PrivateData;
  activities?: Activity[];
  close: () => void;
  open: (panel: Panel) => void;
};

export function Detail({ panel, days, state, devices, activities, close, open }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    dialog.current?.showModal();
    const hide = () => dialog.current?.close();
    window.addEventListener("pagehide", hide);
    return () => window.removeEventListener("pagehide", hide);
  }, []);
  const d = days.at(-1)!;
  const { locked, tonal, night, ouraMessage, tonalMessage } = devices;
  const muscle = panel !== "Unlock" && !(panel in signals);
  const label =
    panel === "Unlock"
      ? "Oura & Tonal"
      : panel === "Muscles"
        ? "Muscle readiness"
        : panel + " · " + state.status[panel];
  const sleepTime = (seconds: number | null) => (seconds == null ? "—" : formatMinutes(Math.round(seconds / 60)));
  function system(region: System) {
    return (
      <>
        <p>{state.reasons[region]}</p>
        {region === "Head" && d.feedback && <p>Garmin feedback · {d.feedback.toLowerCase().replaceAll("_", " ")}</p>}
        {region !== "Cardio" &&
          (night ? (
            <div class="pairs">
              {region === "Head" && (
                <>
                  <div>
                    Oura asleep <strong>{sleepTime(night.seconds)}</strong>
                  </div>
                  <div>
                    Deep · Light · REM · Awake{" "}
                    <strong>{[night.deep, night.light, night.rem, night.awake].map(sleepTime).join(" · ")}</strong>
                  </div>
                </>
              )}
              {region === "Energy" && (
                <div>
                  Oura readiness <strong>{night.readiness ?? "—"}</strong>
                </div>
              )}
            </div>
          ) : (
            <p>{ouraMessage}</p>
          ))}
        {region === "Cardio" && (
          <div class="pairs">
            <p>Recent cardio</p>
            {activities?.length ? (
              activities.slice(0, 3).map((a) => (
                <div>
                  {formatDate(a.date.slice(0, 10))} · {a.name || a.type}
                  <strong>
                    {formatDistanceKm(a.distance_km)} · {formatMinutes(Math.round(a.duration_min))}
                  </strong>
                </div>
              ))
            ) : (
              <p>{activities ? "No recent cardio recorded" : "Activities unavailable"}</p>
            )}
          </div>
        )}
        <h3>Garmin · Last seven days</h3>
        {signals[region].map((m) => {
          const values = weeklySeries(days, m);
          return (
            <div class="history">
              <a href={details(m, d.day)}>
                {m === "load" ? "Rolling 7-day load" : metrics[m][0]} <Icon name="next" size={13} />
              </a>
              {values.every((v) => v != null) && <Sparkline data={values} color={metrics[m][3]} />}
              <div class="days">
                {days.slice(-7).map((row, i) => (
                  <span>
                    {formatDateFull(row.day).split(",")[0]}
                    <b>{display(m, values[i] ?? null)}</b>
                  </span>
                ))}
              </div>
            </div>
          );
        })}
        <p class="fine">
          {
            {
              Head: "Status uses the lowest available sleep score or 100 minus stress.",
              Energy:
                "Status uses mean readiness and battery, minus 15 points per degree of absolute temperature deviation.",
              Heart:
                "The map flags HRV below Garmin’s lower bound or resting HR at least 5 bpm above the prior week’s mean.",
              Cardio: "Load above last week is Steady, more than 30% above is Recover.",
            }[region]
          }{" "}
          These are dashboard indicators only.
        </p>
      </>
    );
  }
  return (
    <dialog
      ref={dialog}
      class="glass"
      aria-labelledby="detail-title"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close();
      }}
    >
      <div class="detail">
        <button class="round close" aria-label="Close detail" onClick={() => dialog.current?.close()}>
          <Icon name="close" />
        </button>
        <p>{muscle ? "Tonal · Current only" : formatDateFull(d.day)}</p>
        <h2 id="detail-title">{label}</h2>
        {panel === "Unlock" ? (
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              const field = e.currentTarget.querySelector("input")!;
              const key = field.value.trim();
              field.value = "";
              if (key) {
                devices.unlock(key);
                dialog.current?.close();
              }
            }}
          >
            <p>One unlock for both devices. Your bearer stays in memory until you lock or leave this dashboard.</p>
            <label>
              Garmin MCP bearer
              <input required type="password" autoComplete="off" spellcheck={false} />
            </label>
            <button class="primary">Unlock</button>
          </form>
        ) : panel === "Muscles" ? (
          <>
            <p>Ready 80–100 · Steady 50–79 · Recover 0–49</p>
            {muscles.map((r) => (
              <button class="result" onClick={() => open(r)}>
                <i class={state.status[r]} />
                {r}
                <b>
                  {tonal?.readiness[r]} {state.status[r]}
                </b>
                <Icon name="next" size={15} />
              </button>
            ))}
          </>
        ) : muscle ? (
          <>
            {d.day !== localToday() && <p>Viewing {formatDate(d.day)}. Tonal provides current readings only.</p>}
            {tonal ? (
              <>
                <div class="pairs">
                  <div>
                    Readiness <strong>{tonal.readiness[panel] ?? "—"} / 100</strong>
                  </div>
                  <div>
                    Strength score <strong>{tonal.strength.muscles[panel] ?? "—"}</strong>
                  </div>
                  <div>
                    Overall strength <strong>{tonal.strength.overall ?? "—"}</strong>
                  </div>
                </div>
                <h3>Recent lifts · All muscles</h3>
                <div class="pairs">
                  {tonal.recent.length ? (
                    tonal.recent.map((w) => (
                      <div>
                        {formatDate(w.at.slice(0, 10))} · {w.name}
                        <strong>
                          {w.minutes} min · {w.reps} reps
                        </strong>
                      </div>
                    ))
                  ) : (
                    <p>No recent lifts</p>
                  )}
                </div>
              </>
            ) : (
              <p>{tonalMessage}</p>
            )}
            <button class="primary" onClick={() => open("Muscles")}>
              All muscles
            </button>
          </>
        ) : (
          system(panel as System)
        )}
        {locked && panel !== "Unlock" && (
          <button class="primary" onClick={() => open("Unlock")}>
            Unlock Oura &amp; Tonal
          </button>
        )}
      </div>
    </dialog>
  );
}
