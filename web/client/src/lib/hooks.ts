import { useState, useEffect } from "preact/hooks";
import { api } from "./api";

export function useApi<T>(path: string, params?: Record<string, string>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const key = path + JSON.stringify(params ?? {});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setData(null);
    setError(null);
    api<T>(path, params)
      .then(value => { if (active) setData(value); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [key]);

  return { data, loading, error };
}
