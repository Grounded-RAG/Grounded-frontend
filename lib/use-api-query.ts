"use client";

import { useCallback, useEffect, useState } from "react";

interface QueryOptions<T> {
  pollIntervalMs?: number;
  shouldPoll?: (data: T) => boolean;
}

export function useApiQuery<T>(loader: () => Promise<T>, deps: React.DependencyList, enabled = true, options: QueryOptions<T> = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(enabled);

  const reload = useCallback(async () => {
    if (!enabled) return null;
    setIsLoading(true);
    setError(null);
    try {
      const result = await loader();
      setData(result);
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
      return null;
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    void reload();
  }, [reload]);

  const { pollIntervalMs = 0, shouldPoll } = options;
  useEffect(() => {
    if (!enabled || isLoading || data === null || pollIntervalMs <= 0 || !shouldPoll?.(data)) return;
    const timer = setTimeout(() => { void reload(); }, pollIntervalMs);
    return () => clearTimeout(timer);
  }, [data, enabled, isLoading, pollIntervalMs, reload, shouldPoll]);

  return { data, error, isLoading, reload, setData };
}
