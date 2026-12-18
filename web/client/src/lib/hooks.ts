import { useState, useEffect } from "preact/hooks";
import { api } from "./api";

export function useApi<T>(path: string, params?: Record<string, string>) {
  const key = path + JSON.stringify(params ?? {});
  const [result, setResult] = useState<{ key: string; data: T | null; error: string | null }>();

  useEffect(() => {
    let current = true;
    api<T>(path, params)
      .then(data => { if (current) setResult({ key, data, error: null }); })
      .catch(e => { if (current) setResult({ key, data: null, error: e.message }); });
    return () => { current = false; };
  }, [key]);

  return result?.key === key ? { ...result, loading: false } : { data: null, loading: true, error: null };
}
