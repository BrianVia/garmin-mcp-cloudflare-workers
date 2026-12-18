import { useEffect, useRef, useState } from "preact/hooks";
import { bodyAnswer, muscles, parseBody, signals, systems, type Region, type Topic, type bodyState } from "../lib/body";
import { display, explain, keyOf, metrics, parse, series, title, type Day, type Question } from "../lib/coach";
import type { PrivateData } from "../lib/usePrivate";
import { formatDate } from "../lib/format";
import { Icon } from "./Icon";

export type Ask = Topic | Question;
const storage = "fusion.pins.v1";
const suggestions = ["How are my legs?", "What’s ready to train?", "Sleep this week"];
const key = (q: Ask) => (typeof q === "string" ? q : keyOf(q));
function heading(q: Ask) {
  if (typeof q !== "string") return title(q);
  if (q === "Ready") return suggestions[1];
  if (q === "Legs") return suggestions[0];
  if (q === "Heart") return "What’s behind my heart status?";
  return q + " · Status";
}
function readPins(): Ask[] {
  try {
    const pins = JSON.parse(localStorage.getItem(storage) || "[]");
    return pins.filter((q: Ask) =>
      typeof q === "string"
        ? [...muscles, ...systems, "Core", "Legs", "Arms", "Ready"].includes(q)
        : q &&
          Object.hasOwn(metrics, q.metric) &&
          typeof q.oura === "boolean" &&
          Number.isInteger(q.days) &&
          q.days >= 1 &&
          q.days <= 30,
    );
  } catch {
    return [];
  }
}

export function useCoach(onAsk: () => void) {
  const [question, setQuestion] = useState<Ask>();
  const [pins, setPins] = useState(readPins);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function focus(e: KeyboardEvent) {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement) && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  function show(q?: Ask) {
    setError("");
    setQuestion(q);
    if (q) {
      onAsk();
      input.current!.value = "";
      input.current!.blur();
      requestAnimationFrame(() => document.querySelector(".answer")?.scrollIntoView({ block: "nearest" }));
    }
  }
  function ask(text: string) {
    const previous = typeof question === "string" ? undefined : question;
    const q = parseBody(text) ?? parse(text, previous);
    if (q) show(q);
    else setError("Try a muscle group or a metric over 1–30 days.");
  }
  const pinned = question && pins.some((q) => key(q) === key(question));
  function pin() {
    if (!question) return;
    const next = pinned ? pins.filter((q) => key(q) !== key(question)) : [question, ...pins];
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      setPins(next);
    } catch {
      setError("Browser storage unavailable. Pin couldn’t be saved.");
    }
  }
  return {
    question,
    show,
    pinned,
    pin,
    bar: (
      <div class="coach">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input.current!.value);
          }}
        >
          <Icon name="ask" size={24} />
          <input
            ref={input}
            aria-label="Ask about your body"
            autoComplete="off"
            placeholder={question ? "Ask a follow-up…" : "Ask about your body…"}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                input.current!.blur();
                show();
              }
            }}
          />
          <kbd>/</kbd>
          <button aria-label="Ask">
            <Icon name="send" size={20} />
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
        <div class="suggestions">
          {pins.map((q) => (
            <button onClick={() => show(q)}>
              <Icon name="pin" size={15} />
              {heading(q)}
            </button>
          ))}
          {suggestions.map((s) => (
            <button onClick={() => ask(s)}>{s}</button>
          ))}
        </div>
      </div>
    ),
  };
}

export function Answer({
  coach,
  days,
  state,
  devices,
  open,
}: {
  coach: ReturnType<typeof useCoach>;
  days: Day[];
  state: ReturnType<typeof bodyState>;
  devices: PrivateData;
  open: (region: Region) => void;
}) {
  const q = coach.question!;
  const { nights, tonal, locked, ouraMessage } = devices;
  function content(q: Ask) {
    if (typeof q === "string") {
      const { text, regions } = bodyAnswer(q, state, tonal);
      return (
        <>
          <p>{text}</p>
          {regions.some((r) => !(r in signals)) && <small>Tonal · Current readings only</small>}
          {regions.map((r) => (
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
      );
    }
    if (q.oura && (locked || ouraMessage === "Oura unavailable"))
      return <p>{ouraMessage}. Check Oura &amp; Tonal access.</p>;
    if (q.oura && days.slice(-q.days).some((d) => !(d.day in nights))) return <p>Matching Oura nights…</p>;
    const rows = series(
      q,
      days,
      Object.values(nights).filter((n) => n != null),
    );
    const answer = explain(q, rows);
    return (
      <>
        <h3>{answer.summary}</h3>
        <p>{answer.detail}</p>
        <table>
          <thead>
            <tr>
              <th>Day</th>
              <th>Garmin</th>
              <th>{q.oura ? "Oura" : "Prior"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.reverse().map((row) => (
              <tr>
                <td>{formatDate(row.day)}</td>
                <td>{display(q.metric, row.value)}</td>
                <td title={row.comparedDay}>{display(q.metric, row.compared)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  }
  return (
    <section class="answer" aria-live="polite">
      <div class="tools">
        <button onClick={coach.pin} aria-pressed={coach.pinned}>
          <Icon name="pin" size={16} />
          {coach.pinned ? "Unpin" : "Pin"}
        </button>
        <button aria-label="Close answer" onClick={() => coach.show()}>
          <Icon name="close" size={17} />
        </button>
      </div>
      <h2>{heading(q)}</h2>
      {content(q)}
    </section>
  );
}
