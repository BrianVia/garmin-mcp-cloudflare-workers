import { useState, useEffect } from "preact/hooks";
import { api } from "./api";

export function useApi<T>(path: string, params?: Record<string, string>) {
  const [result, setResult] = useState<{ key: string; data: T }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const key = path + JSON.stringify(params ?? {});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api<T>(path, params)
      .then(data => { if (active) setResult({ key, data }); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [key]);

  const current = result?.key === key;
  return { data: current ? result.data : null, previous: result?.data, loading: loading || (!current && !error), error };
}
