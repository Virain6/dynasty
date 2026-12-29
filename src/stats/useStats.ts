import { useMemo, useState, useEffect } from "react";
import { readStats } from "../data";
import type { Screen } from "../useRuns";
import { bounds, analyze, type League, type Period } from "./analytics";
export function useStats(
  data: Screen["data"],
  period: Period,
  start: string,
  end: string,
  enabled = true,
) {
  const [attempt, retry] = useState(0);
  const key = useMemo(
    () => ({ data, period, start, end, attempt }),
    [data, period, start, end, attempt],
  );
  const [result, set] = useState<{
    key: typeof key;
    league?: League;
    error?: string;
  }>();
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    async function fetchStats() {
      let range;
      try {
        range = bounds(period, start, end);
      } catch {
        set({
          key,
          error: "Choose valid dates with the end on or after the start.",
        });
        return;
      }
      try {
        const source = await readStats(range);
        if (!current) return;
        if (!source || source.group_id !== data.group_id) {
          set({
            key,
            error: "Access unavailable. Refresh to check membership.",
          });
          return;
        }
        set({ key, league: analyze(source, data.group_id) });
      } catch {
        if (current)
          set({
            key,
            error:
              "Statistics unavailable. Check your connection or refresh access.",
          });
      }
    }
    void fetchStats();
    return () => {
      current = false;
    };
  }, [key, data, period, start, end, enabled]);
  return {
    league: result?.key === key ? result.league : undefined,
    error: result?.key === key ? result.error : undefined,
    retry: () => retry((n) => n + 1),
  };
}
