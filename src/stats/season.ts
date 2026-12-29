import { local, type Booking } from "../domain";
import { analyze, type League, type Line, type Result } from "./analytics";

export function format(g: Result) {
  const [x, y] = [g.a.length, g.b.length];
  return Math.min(x, y) + " v " + Math.max(x, y);
}
export function scoped(
  league: League,
  events: Booking[],
  venue: string,
  size: string,
) {
  if (!venue && !size) return league;
  const included = new Set(
    events.filter((e) => e.location === venue).map((e) => e.id),
  );
  const games = league.games.filter(
    (g) =>
      (!venue || included.has(g.event_id)) && (!size || format(g) === size),
  );
  const played = new Set(games.map((g) => g.event_id));
  return analyze(
    {
      group_id: league.group,
      events: [...league.events.values()].filter(
        (e) => (!venue || included.has(e.id)) && (!size || played.has(e.id)),
      ),
      players: league.players,
      games,
    },
    league.group,
  );
}
export function commonMates(a: Line, b: Line) {
  function counts(line: Line) {
    const map = new Map<string, number>();
    for (const h of line.history)
      for (const id of h.mates) map.set(id, (map.get(id) ?? 0) + 1);
    return map;
  }
  const left = counts(a),
    right = counts(b);
  return [...left]
    .filter(([id]) => right.has(id))
    .map(([id, x]) => ({ id, x, y: right.get(id)! }))
    .sort((l, r) => r.x + r.y - l.x - l.y || l.id.localeCompare(r.id));
}

export function monthly(line: Line) {
  const points = new Map<string, { w: number; gp: number; rate: number }>();
  let w = 0;
  line.history.forEach((h, i) => {
    w += Number(h.win);
    points.set(local(h.event.starts_at).slice(0, 7), {
      w,
      gp: i + 1,
      rate: w / (i + 1),
    });
  });
  return points;
}
type Group = { ids: string[]; gp: number; w: number };
// Each subset of actual participants counts once on that side, even in a larger lineup.
export function combinations(
  league: League,
  size: number,
): (Group & { l: number; rate: number | null })[] | null {
  if (!Number.isInteger(size) || size < 2 || size > 5)
    throw Error("Unsupported size");
  if (size === 2) return league.duos;
  const groups = new Map<string, Group>();
  let remaining = 200000;
  for (const game of league.games)
    for (const [i, line] of [game.a, game.b].entries()) {
      const ids = [...line].sort();
      const win = game.winner_side === (i ? "B" : "A");
      const stack: string[] = [];
      function visit(start: number): boolean {
        if (stack.length === size) {
          if (--remaining < 0) return false;
          const key = stack.join(":");
          const group = groups.get(key) ?? { ids: [...stack], gp: 0, w: 0 };
          group.gp++;
          group.w += Number(win);
          groups.set(key, group);
          return true;
        }
        for (let k = start; k <= ids.length - size + stack.length; k++) {
          stack.push(ids[k]);
          if (!visit(k + 1)) return false;
          stack.pop();
        }
        return true;
      }
      if (!visit(0)) return null;
    }
  return Array.from(groups.values(), (g) => ({
    ...g,
    l: g.gp - g.w,
    rate: g.w / g.gp,
  }));
}
export function rivalries(league: League) {
  const pairs = new Map<string, Group>();
  for (const game of league.games)
    for (const left of game.a)
      for (const right of game.b) {
        const ids = [left, right].sort();
        const key = ids.join(":");
        const g = pairs.get(key) ?? { ids, gp: 0, w: 0 };
        g.gp++;
        g.w += Number((left === ids[0]) === (game.winner_side === "A"));
        pairs.set(key, g);
      }
  return [...pairs.values()]
    .map((g) => ({
      ...g,
      l: g.gp - g.w,
      distance: Math.abs(2 * g.w - g.gp) / g.gp,
    }))
    .sort((a, b) => b.gp - a.gp || a.distance - b.distance);
}
