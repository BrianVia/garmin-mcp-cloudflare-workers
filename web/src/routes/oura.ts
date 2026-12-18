import { Hono } from "hono";
import { z } from "zod";
import { addDays } from "../brief";
import { authorized } from "../auth";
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

async function readNights(day: string, days: number, token: string) {
  const start = addDays(day, 1 - days);
  const signal = AbortSignal.timeout(8000);
  async function collection(name: string) {
    const query = new URLSearchParams({ start_date: start, end_date: addDays(day, 1) });
    const entries: z.infer<typeof row>[] = [];
    for (let page = 0; page < 5; page++) {
      const res = await fetch(`https://api.ouraring.com/v2/usercollection/${name}?${query}`, {
        headers: { Authorization: `Bearer ${token}` }, redirect: "error", signal,
      });
      if (!res.ok) throw new Error("Oura unavailable");
      const { data, next_token } = z.object({
        data: z.array(row), next_token: z.string().nullish(),
      }).parse(await res.json());
      entries.push(...data);
      if (!next_token) return entries;
      query.set("next_token", next_token);
    }
    throw new Error("Incomplete Oura collection");
  }

  const [readiness, sleep, sessions] = await Promise.all([
    collection("daily_readiness"), collection("daily_sleep"), collection("sleep"),
  ]);
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(start, i);
    return summarize(date, readiness.find(r => r.day === date), sleep.find(r => r.day === date),
      sessions.filter(r => r.day === date));
  }).filter(night => night !== null);
}

type Entry = z.infer<typeof row>;
function summarize(day: string, readiness: Entry | undefined, sleep: Entry | undefined, sessions: Entry[]) {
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

export type OuraNight = NonNullable<ReturnType<typeof summarize>>;

export const ouraRoutes = new Hono<Env>();
ouraRoutes.get("/", async (c) => {
  c.header("Cache-Control", "private, no-store");
  if (!(await authorized(c.req.header("Authorization"), c.env.MCP_BEARER))) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const date = z.iso.date().safeParse(c.req.query("date"));
  if (!date.success) return c.json({ error: "Expected YYYY-MM-DD" }, 400);
  const days = z.coerce.number().int().min(1).max(30).safeParse(c.req.query("days") ?? 1);
  if (!days.success) return c.json({ error: "Expected 1–30 days" }, 400);
  try {
    const owner = c.env.OURA_TOKENS?.getByName("owner");
    if (owner) {
      const nights = await readNights(date.data, days.data, await owner.getAccessToken());
      return c.json(c.req.query("days") === undefined ? nights[0] ?? null : nights);
    }
  } catch {
    // OAuth failures can include upstream response bodies. Never log or return them.
  }
  return c.json({ error: "Oura unavailable" }, 503);
});
