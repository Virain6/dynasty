import { completed } from "./context";
import { local, type Booking } from "./domain";
import { rank, summarize, type League, type Result } from "./stats/analytics";

export const periods = ["Last run", "Last 10", "Season", "All time"] as const;
export type WindowChoice = (typeof periods)[number];
export function sampleFor(
  league: League,
  events: Booking[],
  now: number,
  period: WindowChoice,
) {
  const year = local(new Date(now).toISOString()).slice(0, 4);
  const runs = new Set(
    completed(events, now)
      .slice(0, period === "Last run" ? 1 : 10)
      .map((e) => e.id),
  );
  const season = new Set(
    [...league.events.values()]
      .filter((e) => local(e.starts_at).startsWith(year))
      .map((e) => e.id),
  );
  const games = league.games.filter(
    (g) =>
      period === "All time" ||
      (period === "Season" ? season : runs).has(g.event_id),
  );
  return {
    games,
    year,
    season,
    runs: new Set(games.map((g) => g.event_id)).size,
    players: new Set(games.flatMap((g) => [...g.a, ...g.b])).size,
  };
}
export function linesFor(league: League, include: (g: Result) => boolean) {
  return league.lines.flatMap((l) => {
    const h = l.history.filter((a) => include(a.game));
    return h.length ? [summarize(l.person, l.name, h)] : [];
  });
}
export function seasonLeaders(
  league: League,
  ids: Set<string>,
  minimum: number,
) {
  return rank(
    linesFor(league, (g) => ids.has(g.event_id)),
    "rate",
    true,
    minimum,
  ).filter((row) => row.place && row.place <= 5);
}
export type Insight = {
  scored?: boolean;
  value: string;
  label: string;
  detail: string;
};
export function insights(
  league: League,
  games: Result[],
  recap = false,
): Insight[] {
  if (!games.length) return [];
  const ids = new Set(games.map((g) => g.id));
  const lines = linesFor(league, (g) => ids.has(g.id));
  const margins = games.flatMap((g) =>
    g.score_a === null || g.score_b === null
      ? []
      : [Math.abs(g.score_a - g.score_b)],
  );
  const result: Insight[] = [];
  const top = (key: "w" | "best" | "gp", label: string) => {
    const max = Math.max(...lines.map((l) => l[key]));
    if (!max || (key === "best" && max === 1)) return;
    const names = lines
      .filter((l) => l[key] === max)
      .map((l) => l.name)
      .sort();
    result.push({
      value: String(max),
      label,
      detail: names.join(", ") + " · " + games.length + " games in sample",
    });
  };
  if (recap) top("w", "Most wins");
  if (margins.length && !recap) {
    const close = margins.filter((m) => m <= 3).length;
    result.push({
      scored: true,
      value: Math.round((100 * close) / margins.length) + "%",
      label: "Scored games decided by 3 points or fewer",
      detail: close + " of " + margins.length + " scored games",
    });
  }
  top("best", "Longest winning streak");
  if (margins.length)
    result.push({
      scored: true,
      value: recap
        ? String(Math.min(...margins))
        : (margins.reduce((a, b) => a + b, 0) / margins.length).toFixed(1),
      label: recap
        ? "Closest finish · points"
        : "Average winning margin · points",
      detail: margins.length + " of " + games.length + " games scored",
    });
  if (!recap) top("w", "Most wins");
  top("gp", "Most games played");
  return result.slice(0, 3);
}
