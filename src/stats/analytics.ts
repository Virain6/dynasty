import { Temporal } from "@js-temporal/polyfill";
import { zone, local, today, type Player, type Booking } from "../domain";
import type { Game } from "../play";

export const provisionalGames = 10;
export const defaultMeetings = 5;
export const periods = [
  "All Time",
  "This Year",
  "This Month",
  "Last 30 Days",
  "Custom Range",
] as const;
export type Period = (typeof periods)[number];
export function bounds(period: Period, start = "", end = "", now = today()) {
  if (period === "All Time") return { from_time: null, until_time: null };
  const day = Temporal.PlainDate.from(now);
  let first = day,
    until = day.add({ days: 1 });
  if (period === "This Year") {
    first = day.with({ month: 1, day: 1 });
    until = first.add({ years: 1 });
  }
  if (period === "This Month") {
    first = day.with({ day: 1 });
    until = first.add({ months: 1 });
  }
  if (period === "Last 30 Days") first = day.subtract({ days: 29 });
  if (period === "Custom Range") {
    first = Temporal.PlainDate.from(start);
    until = Temporal.PlainDate.from(end).add({ days: 1 });
    if (Temporal.PlainDate.compare(first, until) >= 0)
      throw Error("Invalid range");
  }
  const midnight = (d: Temporal.PlainDate) =>
    d.toZonedDateTime(zone).toInstant().toString();
  return { from_time: midnight(first), until_time: midnight(until) };
}
type Person = Pick<
  Player,
  "id" | "display_name" | "archived_at" | "roster_type"
>;
type Run = Pick<Booking, "id" | "title" | "status" | "starts_at">;
export type Result = Pick<
  Game,
  | "id"
  | "event_id"
  | "sequence"
  | "version"
  | "winner_side"
  | "score_a"
  | "score_b"
  | "a"
  | "b"
> & { archived_at?: string | null };
export type Source = {
  group_id: string;
  players: Person[];
  events: Run[];
  games: Result[];
};
export type Appearance = {
  game: Result;
  event: Run;
  win: boolean;
  side: "A" | "B";
  mates: string[];
  against: string[];
  margin: number | null;
};
function check(value: unknown): asserts value {
  if (!value) throw Error("Invalid statistics snapshot");
}
function index<T extends { id: string }>(items: T[]) {
  check(Array.isArray(items));
  const map = new Map(items.map((x) => [x.id, x]));
  check(
    map.size === items.length &&
      items.every((x) => typeof x.id === "string" && x.id.length),
  );
  return map;
}
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
const score = (n: number) => Number.isInteger(n) && n >= 0 && n <= 2147483647;
function record(gp: number, w: number) {
  return { gp, w, l: gp - w, rate: gp ? w / gp : null };
}
export function summarize(person: Person, name: string, history: Appearance[]) {
  let w = 0,
    streak = 0,
    best = 0,
    total = 0,
    scored = 0;
  const events = new Map<string, number>();
  const trend = history.map(({ win, event, margin }, i) => {
    w += +win;
    streak = win ? Math.max(0, streak) + 1 : Math.min(0, streak) - 1;
    best = Math.max(best, streak);
    if (margin !== null) {
      total += margin;
      scored++;
    }
    events.set(event.id, (events.get(event.id) ?? 0) + Number(win));
    return w / (i + 1);
  });
  const last = history.slice(-10);
  const recent = record(last.length, last.filter((h) => h.win).length);
  return {
    id: person.id,
    name,
    person,
    history,
    ...record(history.length, w),
    ev: events.size,
    events,
    trend,
    streak,
    best,
    recent,
    l10: recent.rate,
    diff: scored ? total / scored : null,
    scored,
  };
}
export type Line = ReturnType<typeof summarize>;
// Only for explicit comparisons. Players without results never enter standings.
export function emptyLine(p: Person, name: string) {
  return summarize(p, name, []);
}
type Pair = { ids: [string, string]; gp: number; w: number };
export function analyze(source: Source, group: string) {
  check(source?.group_id === group);
  const people = index(source.players),
    events = index(source.events);
  index(source.games);
  const names = new Map<string, number>();
  for (const p of people.values()) {
    check(
      typeof p.display_name === "string" &&
        p.display_name.trim() &&
        ["guest", "regular"].includes(p.roster_type),
    );
    const key = p.display_name.toLowerCase();
    names.set(key, (names.get(key) ?? 0) + 1);
  }
  const label = (id: string) => {
    const p = people.get(id)!;
    return (
      p.display_name +
      (names.get(p.display_name.toLowerCase())! > 1
        ? " · " + id.slice(0, 6)
        : "") +
      (p.archived_at ? " · Archived" : "")
    );
  };
  const times = new Map<string, bigint>(),
    months = new Map<string, string>();
  for (const e of events.values()) {
    check(typeof e.title === "string" && typeof e.starts_at === "string");
    times.set(e.id, Temporal.Instant.from(e.starts_at).epochNanoseconds);
    months.set(e.id, local(e.starts_at).slice(0, 7));
  }
  const slots = new Set<string>();
  const games = source.games.filter((g) => g.archived_at == null);
  for (const g of games) {
    const slot = g.event_id + ":" + g.sequence;
    check(
      events.has(g.event_id) &&
        positive(g.sequence) &&
        positive(g.version) &&
        !slots.has(slot),
    );
    slots.add(slot);
    check(
      (g.winner_side === "A" || g.winner_side === "B") &&
        Array.isArray(g.a) &&
        Array.isArray(g.b) &&
        g.a.length &&
        g.b.length,
    );
    const ids = [...g.a, ...g.b];
    check(new Set(ids).size === ids.length && ids.every((p) => people.has(p)));
    const { score_a: a, score_b: b } = g;
    check(
      (a === null && b === null) ||
        (a !== null &&
          b !== null &&
          score(a) &&
          score(b) &&
          (g.winner_side === "A" ? a > b : b > a)),
    );
  }
  games.sort(
    (a, b) =>
      Number(times.get(a.event_id)! - times.get(b.event_id)!) ||
      a.sequence - b.sequence ||
      a.id.localeCompare(b.id),
  );
  const history = new Map<string, Appearance[]>(),
    played = new Set<string>(),
    duos = new Map<string, Pair>();
  const activity = new Map<
    string,
    { month: string; games: number; events: Set<string>; players: Set<string> }
  >();
  for (const game of games) {
    const event = events.get(game.event_id)!,
      month = months.get(event.id)!;
    played.add(event.id);
    const bucket = activity.get(month) ?? {
      month,
      games: 0,
      events: new Set<string>(),
      players: new Set<string>(),
    };
    activity.set(month, bucket);
    bucket.games++;
    bucket.events.add(event.id);
    for (const side of ["A", "B"] as const) {
      const win = game.winner_side === side;
      const team = side === "A" ? game.a : game.b,
        against = side === "A" ? game.b : game.a;
      const margin =
        game.score_a === null
          ? null
          : (side === "A" ? 1 : -1) * (game.score_a - game.score_b!);
      team.forEach((id, i) => {
        bucket.players.add(id);
        const list = history.get(id) ?? [];
        list.push({
          game,
          event,
          win,
          side,
          mates: team.filter((p) => p !== id),
          against,
          margin,
        });
        history.set(id, list);
        for (const other of team.slice(i + 1)) {
          const ids: [string, string] = id < other ? [id, other] : [other, id];
          const key = ids.join(":");
          const pair = duos.get(key) ?? { ids, gp: 0, w: 0 };
          pair.gp++;
          pair.w += +win;
          duos.set(key, pair);
        }
      });
    }
  }
  const lines = Array.from(history, ([id, games]) =>
    summarize(people.get(id)!, label(id), games),
  );
  return {
    lines,
    group:source.group_id,
    players:source.players,
    label,
    games,
    events,
    played: played.size,
    scheduled: source.events.filter((e) => e.status === "scheduled").length,
    average: played.size ? games.length / played.size : null,
    activity: Array.from(activity.values()),
    duos: Array.from(duos.values(), (p) => ({
      ids: p.ids,
      ...record(p.gp, p.w),
    })),
  };
}
export type League = ReturnType<typeof analyze>;
export function relationships(line: Line, opponents = false) {
  const pairs = new Map<string, { gp: number; w: number }>();
  for (const h of line.history)
    for (const id of opponents ? h.against : h.mates) {
      const p = pairs.get(id) ?? { gp: 0, w: 0 };
      p.gp++;
      p.w += +h.win;
      pairs.set(id, p);
    }
  return Array.from(pairs, ([id, p]) => {
    const together = record(p.gp, p.w),
      without = record(line.gp - p.gp, line.w - p.w);
    return {
      id,
      ...together,
      without,
      delta:
        without.rate === null ? null : 100 * (together.rate! - without.rate),
    };
  });
}
export function leaders<T>(list: T[], metric: (v: T) => number | null) {
  let top = -Infinity,
    holders: T[] = [];
  for (const item of list) {
    const value = metric(item);
    if (value === null || value < top) continue;
    if (value > top) {
      top = value;
      holders = [];
    }
    holders.push(item);
  }
  return holders;
}
export const columns = {
  gp: "GP",
  w: "W",
  l: "L",
  rate: "WIN%",
  ev: "EV",
  streak: "STRK",
  best: "BWS",
  l10: "L10",
  diff: "DIFF",
};
export type Metric = keyof typeof columns;
export function rank(
  lines: Line[],
  metric: Metric,
  descending: boolean,
  minimum: number,
) {
  // Eligibility affects rank labels only. All players keep their actual sort order.
  const sorted = [...lines].sort((a, b) => {
    const x = a[metric],
      y = b[metric];
    if (x === null && y !== null) return 1;
    if (y === null && x !== null) return -1;
    return (
      ((x ?? 0) - (y ?? 0)) * (descending ? -1 : 1) ||
      b.gp - a.gp ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id)
    );
  });
  let position = 0,
    place = 0,
    last: number | undefined;
  return sorted.map((line) => {
    const value = line[metric],
      qualified = line.gp >= minimum;
    const eligible = value !== null && (metric !== "rate" || qualified);
    if (eligible) {
      position++;
      if (value !== last) place = position;
      last = value;
    }
    return { line, qualified, place: eligible ? place : null };
  });
}
