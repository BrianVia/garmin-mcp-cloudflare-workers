import { useLayoutEffect, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import type { TonalStatus } from "../../../src/routes/tonal";
import { addDays } from "./coach";

export function usePrivate(day: string, count: number) {
  const [bearer, setBearer] = useState("");
  const [tonal, setTonal] = useState<TonalStatus>();
  const [nights, setNights] = useState<Record<string, OuraNight | null>>({});
  const [error, setError] = useState("");
  const [tonalError, setTonalError] = useState(false);
  const [ouraError, setOuraError] = useState(false);

  function lock(message = "") {
    setBearer("");
    setTonal(undefined);
    setNights({});
    setError(message);
    setTonalError(false);
    setOuraError(false);
  }
  useLayoutEffect(() => {
    const clear = () => lock();
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);

  async function read<T>(path: string, controller: AbortController) {
    const response = await fetch("/api/" + path, {
      headers: { Authorization: "Bearer " + bearer },
      signal: controller.signal,
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) throw response.status;
    return response.json() as Promise<T>;
  }
  function failed(reason: unknown, report: (value: boolean) => void) {
    if (reason === 401) lock("Bearer rejected. Check your Garmin MCP bearer.");
    else report(true);
  }
  useLayoutEffect(() => {
    if (!bearer) return;
    const controller = new AbortController();
    read<TonalStatus>("tonal", controller)
      .then((value) => {
        if (!controller.signal.aborted) setTonal(value);
      })
      .catch((e) => {
        if (!controller.signal.aborted) failed(e, setTonalError);
      });
    return () => controller.abort();
  }, [bearer]);

  useLayoutEffect(() => {
    if (!bearer) return;
    const controller = new AbortController();
    setOuraError(false);
    // Wait for a fling to settle. Only an explicit comparison requests extra nights.
    const timer = setTimeout(async () => {
      try {
        for (let i = 0; i < count; i++) {
          const date = addDays(day, -i);
          if (date in nights) continue;
          const night = await read<OuraNight | null>("oura?date=" + date, controller);
          if (controller.signal.aborted) return;
          setNights((previous) => ({ ...previous, [date]: night }));
        }
      } catch (e) {
        if (!controller.signal.aborted) failed(e, setOuraError);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [bearer, day, count]);

  const locked = !bearer;
  const ouraMessage = locked
    ? "Oura locked"
    : ouraError
      ? "Oura unavailable"
      : !(day in nights)
        ? "Loading Oura…"
        : nights[day] === null
          ? "No Oura night"
          : "";
  const tonalMessage = locked ? "Tonal locked" : tonalError ? "Tonal unavailable" : !tonal ? "Loading Tonal…" : "";
  return {
    locked,
    lock,
    unlock: (key: string) => {
      setError("");
      setBearer(key);
    },
    error,
    night: nights[day] ?? undefined,
    nights,
    tonal,
    ouraMessage,
    tonalMessage,
  };
}
export type PrivateData = ReturnType<typeof usePrivate>;
