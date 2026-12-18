import { useState, useEffect } from "preact/hooks";
import { api } from "./api";

export function useApi<T>(path: string, params?: Record<string, string>) {
  const key = path + JSON.stringify(params ?? {});
  const [result, setResult] = useState<{ key: string; data: T | null; error: string | null }>();

  useEffect(() => {
    if (!path) return;
    let active = true;
    api<T>(path, params)
      .then((data) => active && setResult({ key, data, error: null }))
      .catch((e) => active && setResult({ key, data: null, error: e.message }));
    return () => { active = false; };
  }, [key]);

  if (result?.key !== key) return { data: null, error: null, loading: true };
  return { ...result, loading: false };
}
