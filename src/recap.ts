import type { Booking } from "./domain";
import { teamName, type Play, type Game } from "./play";
import { analyze, type Line } from "./stats/analytics";

export function sideName(g: Game, i: number) {
  const slot = i ? g.source_team_b : g.source_team_a;
  return slot ? teamName(slot - 1) : i ? "Side B" : "Side A";
}
export const recordText = (r: { w: number; l: number }) => r.w + "–" + r.l;
export const percent = (line: Line) =>
  ((line.rate ?? 0) * 100).toFixed(1) + "%";
export function summarizeRun(play: Play, event: Booking, group: string) {
  if (play.games.some((g) => g.event_id !== event.id || g.group_id !== group))
    throw Error("Wrong run");
  const { lines, games } = analyze(
    {
      group_id: group,
      players: play.players,
      events: [event],
      games: play.games,
    },
    group,
  );
  const sorted = lines.sort(
    (a, b) =>
      b.w - a.w || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
  let rank = 0;
  const board = sorted.map((line, i) => {
    if (!i || line.w !== sorted[i - 1].w) rank = i + 1;
    return { ...line, rank };
  });
  const teams = new Map<
    string,
    { slot: number; revision: number; w: number; l: number }
  >();
  let custom = 0;
  for (const g of play.games) {
    if (g.archived_at) continue;
    if (!g.source_team_a || !g.source_team_b) custom++;
    for (const [i, slot] of [g.source_team_a, g.source_team_b].entries()) {
      if (!slot || !g.source_soft_revision) continue;
      const key = g.source_soft_revision + "-" + slot;
      const t = teams.get(key) ?? {
        slot,
        revision: g.source_soft_revision,
        w: 0,
        l: 0,
      };
      if (g.winner_side === (i ? "B" : "A")) t.w++;
      else t.l++;
      teams.set(key, t);
    }
  }
  const multiple = new Set([...teams.values()].map((t) => t.revision)).size > 1;
  const records = [...teams.values()]
    .sort((a, b) => a.revision - b.revision || a.slot - b.slot)
    .map((t) => ({
      ...t,
      name: teamName(t.slot - 1) + (multiple ? " · draw " + t.revision : ""),
    }));
  const margins = games
    .flatMap((g) =>
      g.score_a === null || g.score_b === null
        ? []
        : [{ game: g, margin: Math.abs(g.score_a - g.score_b) }],
    )
    .sort((a, b) => a.margin - b.margin);
  const longest = Math.max(0, ...board.map((p) => p.best));
  return {
    board,
    records,
    custom,
    count: games.length,
    leaders: board.filter((p) => p.rank === 1),
    top: board.filter((p) => p.rank <= 5),
    closest: margins[0],
    longest,
    streaks: board.filter((p) => p.best === longest),
  };
}
export type Summary = ReturnType<typeof summarizeRun>;

export type Format = "Run summary" | "Top five" | "Player performance";
export function sharePages(s: Summary, format: Format) {
  if (format === "Player performance") return 1;
  if (format === "Top five") return Math.ceil(s.top.length / 5);
  return Math.max(
    Math.ceil((s.records.length || s.board.length) / 4),
    Math.ceil(s.leaders.length / 3),
  );
}
export function shareRows(s: Summary, page: number) {
  const rows = s.records.length ? s.records : s.board;
  return {
    records: rows.slice(page * 4, page * 4 + 4),
    leaders: s.leaders.slice(page * 3, page * 3 + 3),
    top: s.top.slice(page * 5, page * 5 + 5),
  };
}
