import { useLayoutEffect, useState } from "preact/hooks";
import type { OuraNight } from "../../../src/routes/oura";
import type { TonalStatus } from "../../../src/routes/tonal";
import { addDays } from "./coach";

export function usePrivate(day: string, count: number) {
  const [tonal, setTonal] = useState<TonalStatus>();
  const [nights, setNights] = useState<Record<string, OuraNight | null>>({});
  const [tonalError, setTonalError] = useState(false);
  const [ouraError, setOuraError] = useState(false);

  async function read<T>(path: string, controller: AbortController) {
    const response = await fetch("/api/" + path, {
      signal: controller.signal,
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) throw response.status;
    return response.json() as Promise<T>;
  }
  useLayoutEffect(() => {
    const controller = new AbortController();
    read<TonalStatus>("tonal", controller)
      .then((value) => {
        if (!controller.signal.aborted) setTonal(value);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setTonalError(true);
      });
    return () => controller.abort();
  }, []);

  useLayoutEffect(() => {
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
        if (!controller.signal.aborted) setOuraError(true);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [day, count]);

  const ouraMessage = ouraError
      ? "Oura unavailable"
      : !(day in nights)
        ? "Loading Oura…"
        : nights[day] === null
          ? "No Oura night"
          : "";
  const tonalMessage = tonalError ? "Tonal unavailable" : !tonal ? "Loading Tonal…" : "";
  return {
    night: nights[day] ?? undefined,
    nights,
    tonal,
    ouraMessage,
    tonalMessage,
  };
}
export type PrivateData = ReturnType<typeof usePrivate>;
