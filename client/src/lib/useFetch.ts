import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

type Query = Record<string, string | number | null | undefined>;

/** Ambil data GET dan sediakan reload(). Query di-serialisasi supaya stabil. */
export function useFetch<T>(path: string | null, query?: Query) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const key = JSON.stringify(query || {});
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return;
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<T>(path, JSON.parse(key));
      if (id === seq.current) setData(res);
    } catch (e) {
      if (id === seq.current) setError((e as Error).message);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [path, key]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}
