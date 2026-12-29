import { leaders, relationships, type Line } from "./analytics";

export function milestones(line: Line) {
  const wins = line.history.filter((h) => h.win);
  return [100, 50, 1]
    .filter((n) => wins.length >= n)
    .map((n) => ({ n, at: wins[n - 1] }));
}
export function recentRuns(line: Line) {
  const runs = new Map<
    string,
    { title: string; date: string; w: number; l: number }
  >();
  for (const { event, win } of line.history) {
    const row = runs.get(event.id) ?? {
      title: event.title,
      date: event.starts_at,
      w: 0,
      l: 0,
    };
    if (win) row.w++;
    else row.l++;
    runs.set(event.id, row);
  }
  return [...runs].reverse().slice(0, 3);
}
export function matchups(line: Line, against: boolean, minimum: number) {
  const rows = relationships(line, against);
  const qualified = rows.filter((p) => p.gp >= minimum);
  return {
    rows,
    most: leaders(rows, (p) => p.w || null),
    highest: leaders(qualified, (p) => p.rate),
    lowest: leaders(qualified, (p) => -p.rate!),
    closest: leaders(qualified, (p) => -Math.abs(p.w - p.l) / p.gp),
  };
}
export function comparePair(a: Line, b: Line) {
  const together = relationships(a).find((p) => p.id === b.id);
  const against = relationships(a, true).find((p) => p.id === b.id);
  return {
    together,
    against,
    other: relationships(b).find((p) => p.id === a.id),
    meetings: a.history.filter((h) => h.against.includes(b.id)),
    shared: a.history.filter((h) => h.mates.includes(b.id)),
  };
}
