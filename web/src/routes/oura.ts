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

async function readNight(day: string, token: string) {
  const end = new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10);
  const query = new URLSearchParams({ start_date: day, end_date: end });
  const signal = AbortSignal.timeout(8000);
  async function collection(name: string) {
    const res = await fetch(`https://api.ouraring.com/v2/usercollection/${name}?${query}`, {
      headers: { Authorization: `Bearer ${token}` }, redirect: "manual", signal,
    });
    if (!res.ok) throw new Error("Oura unavailable");
    const { data } = z.object({ data: z.array(row) }).parse(await res.json());
    return data.filter((entry) => entry.day === day);
  }

  const [[readiness], [sleep], sessions] = await Promise.all([
    collection("daily_readiness"), collection("daily_sleep"), collection("sleep"),
  ]);
  const night = sessions.filter((s) => s.type === "long_sleep")
    .sort((a, b) => (b.total_sleep_duration ?? 0) - (a.total_sleep_duration ?? 0))[0];
  if (!readiness && !sleep && !night) return null;
  return {
    day,
    readiness: readiness?.score ?? null,
    temperature: readiness?.temperature_deviation ?? null,
    score: sleep?.score ?? null,
    seconds: night?.total_sleep_duration ?? null,
    deep: night?.deep_sleep_duration ?? null,
    light: night?.light_sleep_duration ?? null,
    rem: night?.rem_sleep_duration ?? null,
    awake: night?.awake_time ?? null,
    hrv: night?.average_hrv ?? null,
    resting: night?.lowest_heart_rate ?? null,
  };
}

export type OuraNight = NonNullable<Awaited<ReturnType<typeof readNight>>>;

export const ouraRoutes = new Hono<Env>();
ouraRoutes.get("/", async (c) => {
  c.header("Cache-Control", "private, no-store");
  if (!(await owner(c.req, c.env))) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const date = z.iso.date().safeParse(c.req.query("date"));
  if (!date.success) return c.json({ error: "Expected YYYY-MM-DD" }, 400);
  try {
    const owner = c.env.OURA_TOKENS?.getByName("owner");
    if (owner) return c.json(await readNight(date.data, await owner.getAccessToken()));
  } catch (error) {
    // OAuth failures can include upstream response bodies. Log only the error type.
    console.error("oura read failed:", error instanceof Error ? error.name : typeof error);
  }
  return c.json({ error: "Oura unavailable" }, 503);
});
