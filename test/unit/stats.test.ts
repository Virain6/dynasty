import { expect, test } from "vitest";
import {
  analyze,
  bounds,
  rank,
  relationships,
  leaders,
  columns,
  type Source,
  type Result,
  type Metric,
} from "../../src/stats/analytics";
function result(
  i: number,
  a: string,
  b: string,
  win: "A" | "B",
  scores?: [number, number],
  event_id = "E1",
): Result {
  return {
    id: "G" + i,
    event_id,
    sequence: i,
    version: 1,
    a: a.split(" "),
    b: b.split(" "),
    winner_side: win,
    score_a: scores?.[0] ?? null,
    score_b: scores?.[1] ?? null,
  };
}
function fixture(): Source {
  return {
    group_id: "team",
    players: Array.from({ length: 12 }, (_, i) => ({
      id: String(i + 1),
      display_name: "P" + (i + 1),
      archived_at: null,
      roster_type: "regular",
    })),
    events: [
      "2030-02-01T01:00Z",
      "2030-02-01T15:00Z",
      "2030-02-02T10:00Z",
      "2030-02-03T10:00Z",
    ].map((starts_at, i) => ({
      id: "E" + (i + 1),
      title: "Run",
      status: i === 2 ? "scheduled" : "completed",
      starts_at,
    })),
    games: [
      result(1, "1 2", "3 4", "A", [11, 7]),
      result(2, "1 3", "2 5", "B"),
      result(3, "1 2", "3 5", "B", [9, 11], "E2"),
    ],
  };
}
const run = (s: Source) => analyze(s, "team");
const player = (s: Source, id = "1") => run(s).lines.find((l) => l.id === id)!;
test("roadmap totals, dates, records, actual sides and cumulative form", () => {
  const s = fixture();
  s.games.reverse();
  const l = run(s);
  expect(l).toMatchObject({ played: 2, scheduled: 1, average: 1.5 });
  expect(l.activity.map((m) => [m.month, m.games, m.players.size])).toEqual([
    ["2030-01", 2, 5],
    ["2030-02", 1, 4],
  ]);
  expect(l.lines.length).toBe(5);
  expect(player(s)).toMatchObject({
    gp: 3,
    w: 1,
    l: 2,
    ev: 2,
    streak: -2,
    best: 1,
    trend: [1, 0.5, 1 / 3],
    diff: 1,
    scored: 2,
    recent: { w: 1, l: 2 },
  });
  expect(player(s, "4")).toMatchObject({
    w: 0,
    l: 1,
    rate: 0,
    diff: -4,
    best: 0,
  });
  expect(player(s, "5")).toMatchObject({ w: 2, l: 0, diff: 2, scored: 1 });
  expect(leaders(l.lines, (p) => p.best).map((p) => p.id)).toEqual(["2", "5"]);
  expect(l.duos.find((p) => p.ids.join() === "1,2")).toMatchObject({
    gp: 2,
    w: 1,
  });
  expect(s.games[0].id).toBe("G3");
});
test("pair symmetry, opposite results, without includes head-to-head", () => {
  const s = fixture();
  const p = player(s),
    q = player(s, "2");
  expect(relationships(p).find((x) => x.id === "2")).toMatchObject({
    gp: 2,
    w: 1,
    l: 1,
    without: { gp: 1, w: 0, rate: 0 },
    delta: 50,
  });
  expect(relationships(q).find((x) => x.id === "1")).toMatchObject({
    gp: 2,
    w: 1,
  });
  expect(relationships(p, true).find((x) => x.id === "2")).toMatchObject({
    gp: 1,
    w: 0,
  });
  expect(relationships(q, true).find((x) => x.id === "1")).toMatchObject({
    gp: 1,
    w: 1,
  });
  expect(relationships(player(s, "4"))[0].delta).toBeNull();
  s.games = [
    result(1, "1 2", "4", "A"),
    result(2, "2 1", "4", "A"),
    result(3, "1 2", "4", "B"),
    result(4, "1 3", "4", "A"),
  ];
  const rows = relationships(player(s));
  expect(leaders(rows, (r) => r.w)[0].id).toBe("2");
  expect(leaders(rows, (r) => r.rate)[0].id).toBe("3");
  expect(leaders(rows, (r) => (r.gp >= 2 ? r.rate : null))[0].id).toBe("2");
});
test("archive all three, restore, correct and retain permanent identities", () => {
  const s = fixture();
  s.games[2].archived_at = "archived";
  expect(run(s)).toMatchObject({ played: 1, average: 2 });
  expect(player(s)).toMatchObject({ gp: 2, diff: 4, scored: 1 });
  expect(player(s, "5").diff).toBeNull();
  s.games.forEach((g) => (g.archived_at = "archived"));
  expect(run(s)).toMatchObject({
    games: [],
    played: 0,
    lines: [],
    duos: [],
    average: null,
    activity: [],
  });
  s.games.forEach((g) => (g.archived_at = null));
  expect(player(s).gp).toBe(3);
  s.games[1].winner_side = "A";
  expect(player(s)).toMatchObject({ w: 2, best: 2, streak: -1, diff: 1 });
  s.games[0].b = ["3", "6"];
  s.players[0].archived_at = "archived";
  s.players[0].display_name = "P2";
  expect(player(s)).toMatchObject({ w: 2, name: "P2 · 1 · Archived" });
  expect(player(s, "4")).toBeUndefined();
  expect(player(s, "6").l).toBe(1);
});
test("borrowed player, uneven teams, game-only participant, valid zero and unknown", () => {
  const s = fixture();
  s.games = [
    result(1, "1 2 3 4", "9 10 11 5", "B"),
    result(2, "1 2 3 4", "9 10 12", "A", [11, 0]),
  ];
  expect(run(s).lines).toHaveLength(9);
  expect(player(s, "12")).toMatchObject({ l: 1, diff: -11, scored: 1 });
  expect(player(s, "5")).toMatchObject({ gp: 1, w: 1, diff: null });
  expect(player(s, "11")).toMatchObject({ gp: 1, w: 1, diff: null });
  expect(player(s, "7")).toBeUndefined();
});
test("range cutoffs, leap day and Toronto DST", () => {
  expect(bounds("All Time")).toEqual({ from_time: null, until_time: null });
  expect(bounds("Custom Range", "2026-03-08", "2026-03-08")).toEqual({
    from_time: "2026-03-08T05:00:00Z",
    until_time: "2026-03-09T04:00:00Z",
  });
  expect(bounds("Custom Range", "2026-11-01", "2026-11-01")).toEqual({
    from_time: "2026-11-01T04:00:00Z",
    until_time: "2026-11-02T05:00:00Z",
  });
  expect(bounds("This Month", "", "", "2024-02-29").until_time).toBe(
    "2024-03-01T05:00:00Z",
  );
  expect(bounds("This Year", "", "", "2026-03-15").from_time).toBe(
    "2026-01-01T05:00:00Z",
  );
  expect(bounds("Last 30 Days", "", "", "2026-03-15").from_time).toBe(
    "2026-02-14T05:00:00Z",
  );
  expect(() => bounds("Custom Range", "2026-02-02", "2026-01-01")).toThrow();
});
test("signed streaks, skipped games and L10, stable event ties", () => {
  const s = fixture();
  s.games = Array.from({ length: 11 }, (_, i) =>
    result(i + 1, "1", "2", i ? "A" : "B"),
  );
  s.games.push(result(1, "3", "4", "B", undefined, "E2"));
  s.games.at(-1)!.id = "extra";
  s.events[1].starts_at = s.events[0].starts_at;
  expect(player(s)).toMatchObject({
    gp: 11,
    streak: 10,
    best: 10,
    recent: { w: 10, l: 0 },
  });
  expect(
    run(s)
      .games.slice(0, 2)
      .map((g) => g.id),
  ).toEqual(["extra", "G1"]);
});
test("sort both ways without eligibility bias, competition ties, missing last", () => {
  const lines = run(fixture()).lines;
  expect(rank(lines, "rate", true, 10)[0]).toMatchObject({
    line: { id: "5" },
    qualified: false,
    place: null,
  });
  expect(rank(lines, "gp", true, 1).map((x) => x.place)).toEqual([
    1, 1, 1, 4, 5,
  ]);
  lines[0].diff = null;
  for (const k of Object.keys(columns) as Metric[])
    for (const desc of [true, false]) {
      const rows = rank(lines, k, desc, 1);
      const values = rows.map((r) => r.line[k]).filter((n) => n !== null);
      expect(values).toEqual(
        [...values].sort((a, b) => (desc ? b - a : a - b)),
      );
      if (k === "diff") expect(rows.at(-1)?.line.diff).toBeNull();
    }
});
test("reject malformed or foreign snapshots as a unit", () => {
  for (const invalid of [
    { a: [] },
    { a: ["3"] },
    { a: ["1", "1"] },
    { a: ["missing"] },
    { score_b: null },
    { score_a: 7 },
    { score_a: 7.5 },
    { winner_side: "B" },
    { event_id: "foreign" },
  ]) {
    const s = fixture();
    Object.assign(s.games[0], invalid);
    expect(() => run(s)).toThrow();
  }
  const s = fixture();
  s.games.push(s.games[0]);
  expect(() => run(s)).toThrow();
  expect(() => analyze(fixture(), "other")).toThrow();
});
test("synthetic growth check, four-player sides", () => {
  for (const n of [10, 1100, 5000]) {
    const s = fixture();
    s.games = Array.from({ length: n }, (_, i) =>
      result(i + 1, "1 2 3 4", "5 6 7 8", i % 2 ? "B" : "A"),
    );
    const start = performance.now();
    const l = run(s);
    const split = relationships(l.lines[0]);
    console.log(
      n,
      "games · engine plus one teammate split (ms)",
      (performance.now() - start).toFixed(1),
    );
    expect(split[0].gp).toBe(n);
    expect(l.duos.length).toBe(12);
    expect(l.lines.every((p) => p.gp === n)).toBe(true);
  }
});
