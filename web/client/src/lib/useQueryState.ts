import { useLocation } from "preact-iso";
import { offset, today, validDay } from "./commands";

export function useQueryState(key: string, defaultValue = ""): [string, (v: string) => void] {
  const { path, query, route } = useLocation();
  return [query[key] ?? defaultValue, value => {
    const params = new URLSearchParams(query);
    if (!value || value === defaultValue) params.delete(key);
    else params.set(key, value);
    route(path + (params.size ? "?" + params : ""), true);
  }];
}

export function useWindow() {
  const { query } = useLocation();
  const end = validDay(query.end) ? query.end : validDay(query.date) ? query.date : today();
  const days = /^[1-9]\d{0,2}$/.test(query.days ?? "") && Number(query.days) <= 365 ? Number(query.days) : 30;
  return { days, end, start: offset(end, 1 - days) };
}
