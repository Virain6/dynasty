import { confirmed, search, type Snapshot } from "./domain";
import type { GameRow } from "./rows";
export type Teams = string[][];
export type Game = GameRow & {
  a: string[];
  b: string[];
  winner_side: "A" | "B";
};
export type Play = Pick<Snapshot, "players" | "attendance"> & {
  revision: number;
  teams: Teams;
  games: Game[];
};
export type Mutation =
  | { op: "teams"; version: number; teams: Teams }
  | { op: "archive"; id: string; version: number; archived: boolean }
  | {
      op: "game";
      id?: string;
      version: number;
      a: string[];
      b: string[];
      only: string[];
      winner_side: string;
      score_a: number | null;
      score_b: number | null;
      reviewed: number;
      source_team_a: number | null;
      source_team_b: number | null;
      source_soft_revision: number | null;
    };

export function sizes(n: number, target: number, count?: number, even = false) {
  if (
    !Number.isSafeInteger(n) ||
    n < 2 ||
    !Number.isSafeInteger(target) ||
    target < 1
  )
    return [];
  const k = count ?? Math.max(2, Math.ceil(n / target));
  if (!Number.isInteger(k) || k < 2 || k > n) return [];
  return Array.from({ length: k }, (_, i) =>
    even || count !== undefined || n <= target
      ? Math.floor(n / k) + Number(i < n % k)
      : Math.min(target, n - i * target),
  );
}
export function distribute(
  pool: string[],
  parts: number[],
  draw?: () => number,
) {
  const ids = [...pool];
  if (
    new Set(ids).size !== ids.length ||
    parts.length < 2 ||
    parts.some((n) => !Number.isInteger(n) || n < 1) ||
    parts.reduce((a, b) => a + b, 0) !== ids.length
  )
    throw Error("Invalid partition");
  if (draw)
    for (let n = ids.length; n > 1; n--) {
      const limit = Math.floor(2 ** 32 / n) * n;
      let value = draw();
      while (value >= limit) value = draw();
      const j = value % n;
      [ids[n - 1], ids[j]] = [ids[j], ids[n - 1]];
    }
  let offset = 0;
  return parts.map((n) => ids.slice(offset, (offset += n)));
}
export function changeTeams(teams: Teams, id: string, target: number | string) {
  if (typeof target === "string")
    return teams.map((t) =>
      t.map((p) => (p === id ? target : p === target ? id : p)),
    );
  return teams.map((t, i) => [
    ...t.filter((p) => p !== id),
    ...(i === target ? [id] : []),
  ]);
}
export function differences(teams: Teams, pool: string[]) {
  const assigned = teams.flat();
  const added = pool.filter((p) => !assigned.includes(p));
  const removed = assigned.filter((p) => !pool.includes(p));
  return { added, removed, stale: !!(added.length || removed.length) };
}
export function roster(data: Snapshot, event: string) {
  const yes = confirmed(data, event);
  const pool = yes.filter((p) => !p.archived_at).map((p) => p.id);
  const archived = yes.filter((p) => p.archived_at);
  function name(id: string) {
    const player = data.players.find((p) => p.id === id);
    if (!player) return "Unavailable";
    const duplicate = data.players.some(
      (p) =>
        p.id !== id &&
        p.display_name.toLowerCase() === player.display_name.toLowerCase(),
    );
    return (
      player.display_name +
      (duplicate ? " · " + id.slice(0, 6) : "") +
      (player.archived_at ? " · Archived" : "")
    );
  }
  return { pool, archived, name };
}
export type Roster = ReturnType<typeof roster>;
export function candidates(
  data: Snapshot,
  term: string,
  pool: string[],
  rest: string[],
  playing: string[],
) {
  return search(data.players, term)
    .filter((p) => !playing.includes(p.id))
    .map(({ id }) => ({
      id,
      rank: !pool.includes(id) ? 2 : rest.includes(id) ? 0 : 1,
    }))
    .sort((a, b) => a.rank - b.rank);
}
export function invalidResult(
  a: string[],
  b: string[],
  winner: string,
  x: string,
  y: string,
) {
  if (!a.length || !b.length) return "Choose players for both sides.";
  if (new Set([...a, ...b]).size !== a.length + b.length)
    return "Each player can play only once.";
  if (!["A", "B"].includes(winner)) return "Choose a winner.";
  if (!x && !y) return "";
  if (![x, y].every((v) => /^\d+$/.test(v) && Number(v) <= 2147483647))
    return "Enter two whole nonnegative scores or clear both.";
  if (winner === "A" ? +x <= +y : +y <= +x)
    return "The winner must have the higher score.";
  return "";
}
