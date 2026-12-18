import { useLocation } from "preact-iso";

/** Replace filter changes in-place so Back returns to the previous page. */
export function useQueryState(key: string, defaultValue = ""): [string, (value: string) => void] {
  const { query, route } = useLocation();
  function update(value: string) {
    const url = new URL(window.location.href);
    if (!value || value === defaultValue) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
    route(url.pathname + url.search + url.hash, true);
  }
  return [query[key] ?? defaultValue, update];
}
