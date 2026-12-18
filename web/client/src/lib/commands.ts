export const views = [
  ["/", "Overview"], ["/sleep", "Sleep"], ["/heart-rate", "Heart"],
  ["/stress", "Stress"], ["/activities", "Activities"], ["/training", "Training"],
  ["/trends", "Trends"], ["/oura", "Oura"],
] as const;

export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
export const offset = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);

export function validDay(day?: string): day is string {
  return !!day && /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day))
    && offset(day, 0) === day && day <= today();
}

export function dated(path: string, end: string) {
  return path + (path.includes("?") ? "&" : "?") + "end=" + end;
}

const metrics = {
  rhr: "resting_hr", hrv: "hrv", sleep: "sleep_hours", battery: "body_battery",
  stress: "stress", steps: "steps", readiness: "training_readiness", weight: "weight",
  calories: "calories", floors: "floors", spo2: "spo2", intensity: "active_minutes",
};
export function commandUrl(input: string, end: string) {
  const cmd = input.trim().toLowerCase().replace(/\s+/g, " ");
  if (cmd === "today") return "/";
  const day = cmd.match(/^day (.+)$/)?.[1];
  if (validDay(day)) return dated("/", day);
  const compare = cmd.match(/^(sleep|hrv|rhr) vs oura$/);
  if (compare) return dated("/oura?metric=" + compare[1], end);
  const view = views.find(([, name]) => name.toLowerCase() === cmd);
  if (view) return dated(view[0], end);
  const match = cmd.match(/^(trend )?(\w+) ([1-9]\d{0,2})d$/);
  if (!match || Number(match[3]) > 365) return;
  const [, trend, metric, days] = match;
  if (!trend && metric === "sleep") return dated("/sleep?days=" + days, end);
  if (!metric || !Object.hasOwn(metrics, metric)) return;
  return dated("/trends?metric=" + metrics[metric as keyof typeof metrics] + "&days=" + days, end);
}

export function suggestions(end: string) {
  return ["sleep 7d", "hrv vs oura", "trend rhr 90d", "day " + offset(end, -1), "today",
    ...views.map(([, name]) => name.toLowerCase()),
    ...Object.keys(metrics).map(m => "trend " + m + " 30d"), "sleep vs oura", "rhr vs oura"];
}
