import { Hono } from "hono";
import { z } from "zod";
import { owner } from "../auth";
import type { Env } from "../server";

const readiness = z.record(z.string(), z.number());
const strength = z.array(z.object({
  bodyRegionDisplay: z.string().nullish(),
  strengthBodyRegion: z.string(),
  score: z.number(),
  familyActivity: z.array(z.object({ strengthFamily: z.string(), score: z.number() })).nullish(),
}));
const workouts = z.array(z.object({
  name: z.string().nullish(),
  timestamp: z.string().nullish(),
  duration: z.number().nullish(),
  totalVolume: z.number().nullish(),
  totalReps: z.number().nullish(),
  targetArea: z.string().nullish(),
}));

type Session = { getUserId(): Promise<string>; api(path: string): Promise<unknown> };

async function readTonal(session: Session) {
  const user = `/users/${await session.getUserId()}`;
  const [ready, scores, history] = await Promise.all([
    session.api(`${user}/muscle-readiness/current`).then((v) => readiness.parse(v)),
    session.api(`${user}/strength-scores/current`).then((v) => strength.parse(v)),
    session.api(`${user}/activity-summaries`).then((v) => workouts.parse(v)),
  ]);
  const region = Object.fromEntries(scores.map((s) => [s.strengthBodyRegion, Math.round(s.score)]));
  return {
    readiness: ready,
    strength: {
      overall: region.Overall ?? null,
      upper: region["Upper Body"] ?? null,
      lower: region["Lower Body"] ?? null,
      core: region.Core ?? null,
      muscles: Object.fromEntries(scores.flatMap((s) => s.familyActivity ?? [])
        .map((f) => [f.strengthFamily, Math.round(f.score)])),
    },
    recent: history
      .filter((w) => w.timestamp)
      .sort((a, b) => Date.parse(b.timestamp!) - Date.parse(a.timestamp!))
      .slice(0, 5)
      .map((w) => ({
        name: w.name ?? "Workout",
        at: w.timestamp!,
        minutes: Math.round((w.duration ?? 0) / 60),
        volume: w.totalVolume ?? 0,
        reps: w.totalReps ?? 0,
        target: w.targetArea || null,
      })),
  };
}

export type TonalStatus = Awaited<ReturnType<typeof readTonal>>;

export const tonalRoutes = new Hono<Env>();
tonalRoutes.get("/", async (c) => {
  c.header("Cache-Control", "private, no-store");
  if (!(await owner(c.req, c.env))) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  try {
    const owner = c.env.TONAL_SESSION?.getByName("owner");
    if (owner) return c.json(await readTonal(owner));
  } catch (error) {
    // Tonal errors can include upstream response bodies. Log only the error type.
    console.error("tonal read failed:", error instanceof Error ? error.name : typeof error);
  }
  return c.json({ error: "Tonal unavailable" }, 503);
});
