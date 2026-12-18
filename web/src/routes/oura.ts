import { Hono } from "hono";
import { z } from "zod";
import { owner } from "../auth";
import type { Env } from "../server";

const row = z.object({
  day: z.string(),
  score: z.number().nullish(),
  temperature_deviation: z.number().nullish(),
  type: z.string().nullish(),
  total_sleep_duration: z.number().nullish(),
  deep_sleep_duration: z.number().nullish(),
  light_sleep_duration: z.number().nullish(),
  rem_sleep_duration: z.number().nullish(),
  awake_time: z.number().nullish(),
  average_hrv: z.number().nullish(),
  lowest_heart_rate: z.number().nullish(),
});

const shift = (day: string, days: number) => new Date(Date.parse(day) + days * 86400000).toISOString().slice(0, 10);

/** Every Oura night whose wake date falls in the `count` days ending on `day`, oldest first. */
async function readNights(day: string, count: number, token: string) {
  const first = shift(day, 1 - count);
  const query = new URLSearchParams({ start_date: first, end_date: shift(day, 1) });
  const signal = AbortSignal.timeout(8000);
  async function collection(name: string) {
    // Workers rejects redirect "error"; with "manual" a 3xx fails the ok check below.
    const res = await fetch(`https://api.ouraring.com/v2/usercollection/${name}?${query}`, {
      headers: { Authorization: `Bearer ${token}` }, redirect: "manual", signal,
    });
    if (!res.ok) throw new Error("Oura unavailable");
    const { data } = z.object({ data: z.array(row) }).parse(await res.json());
    return data.filter((entry) => entry.day >= first && entry.day <= day);
  }

  const [readiness, sleep, sessions] = await Promise.all([
    collection("daily_readiness"), collection("daily_sleep"), collection("sleep"),
  ]);
  const days = Array.from({ length: count }, (_, i) => shift(first, i));
  return days.flatMap((wake) => {
    const ready = readiness.find((r) => r.day === wake);
    const score = sleep.find((r) => r.day === wake);
    const night = sessions.filter((s) => s.day === wake && s.type === "long_sleep")
      .sort((a, b) => (b.total_sleep_duration ?? 0) - (a.total_sleep_duration ?? 0))[0];
    if (!ready && !score && !night) return [];
    return [{
      day: wake,
      readiness: ready?.score ?? null,
      temperature: ready?.temperature_deviation ?? null,
      score: score?.score ?? null,
      seconds: night?.total_sleep_duration ?? null,
      deep: night?.deep_sleep_duration ?? null,
      light: night?.light_sleep_duration ?? null,
      rem: night?.rem_sleep_duration ?? null,
      awake: night?.awake_time ?? null,
      hrv: night?.average_hrv ?? null,
      resting: night?.lowest_heart_rate ?? null,
    }];
  });
}

export type OuraNight = Awaited<ReturnType<typeof readNights>>[number];

export const ouraRoutes = new Hono<Env>();
ouraRoutes.get("/", async (c) => {
  c.header("Cache-Control", "private, no-store");
  if (!(await owner(c.req, c.env))) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const date = z.iso.date().safeParse(c.req.query("date"));
  const days = z.coerce.number().int().min(1).max(31).default(1).safeParse(c.req.query("days"));
  if (!date.success || !days.success) return c.json({ error: "Expected date=YYYY-MM-DD and days=1..31" }, 400);
  try {
    const owner = c.env.OURA_TOKENS?.getByName("owner");
    if (owner) return c.json(await readNights(date.data, days.data, await owner.getAccessToken()));
  } catch (error) {
    // OAuth failures can include upstream response bodies. Log only the error type.
    console.error("oura read failed:", error instanceof Error ? error.name : typeof error);
  }
  return c.json({ error: "Oura unavailable" }, 503);
});
