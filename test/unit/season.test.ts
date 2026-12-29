import { expect, test } from "vitest";
import {
  analyze,
  bounds,
  type Result,
  type Source,
} from "../../src/stats/analytics";
import {
  commonMates,
  monthly,
  combinations,
  rivalries,
  scoped,
  format,
} from "../../src/stats/season";
import { comparePair } from "../../src/stats/playerFacts";
import type { Booking } from "../../src/domain";

const events = [
  "2034-01-01T04:59:59Z",
  "2034-01-01T05:00Z",
  "2034-02-01T05:00Z",
].map(
  (starts_at, i) =>
    ({
      id: "run" + i,
      title: "Run",
      starts_at,
      status: "completed",
      location: i === 1 ? "East" : "West",
    }) as Booking,
);
const players: Source["players"] = "abcdefgh"
  .split("")
  .map((id) => ({
    id,
    display_name: id,
    roster_type: "regular",
    archived_at: null,
  }));
function game(
  n: number,
  a: string,
  b: string,
  win: boolean,
  event = 1,
): Result {
  return {
    id: "g" + n,
    event_id: events[event].id,
    sequence: n,
    version: 1,
    winner_side: win ? "A" : "B",
    a: a.split(""),
    b: b.split(""),
    score_a: null,
    score_b: null,
  };
}
function league(games: Result[]) {
  return analyze({ group_id: "g", events, players, games }, "g");
}
test("Toronto calendar seasons and month-end cumulative rates use the run instant", () => {
  const range = bounds("This Year", "", "", "2034-04-10");
  expect(range).toEqual({
    from_time: "2034-01-01T05:00:00Z",
    until_time: "2035-01-01T05:00:00Z",
  });
  const l = league([
    game(1, "ab", "cd", true, 0),
    game(2, "ac", "bd", false),
    game(3, "ad", "bc", true, 2),
  ]);
  expect([...monthly(l.lines[0])].map(([m, p]) => [m, p.rate])).toEqual([
    ["2033-12", 1],
    ["2034-01", 0.5],
    ["2034-02", 2 / 3],
  ]);
});
test("all actual participants count, same-side subsets counted once, reversed sides retained", () => {
  const g = game(1, "abcde", "fg", true);
  const l = league([
    g,
    game(2, "fg", "edcba", true),
    { ...game(3, "abcde", "fg", true), archived_at: "now" },
  ]);
  for (const [n, count] of [
    [2, 11],
    [3, 10],
    [4, 5],
    [5, 1],
  ]) {
    const groups = combinations(l, n)!;
    expect(groups).toHaveLength(count);
    expect(groups.every((x) => x.gp === 2 && x.w === 1 && x.rate === 0.5)).toBe(
      true,
    );
  }
  expect(rivalries(l)).toHaveLength(10);
  expect(rivalries(l).every((x) => x.w === 1 && x.l === 1)).toBe(true);
  expect(format(g)).toBe("2 v 5");
  expect(l.lines[0].diff).toBeNull();
});
test("shared and opposing denominators, common mates, missing samples and filters", () => {
  const l = league([
    game(1, "abc", "d", true),
    game(2, "ac", "bd", false),
    game(3, "bc", "d", true, 2),
    game(4, "ab", "c", false),
  ]);
  const [a, b] = l.lines;
  const pair = comparePair(a, b);
  expect(pair.together).toMatchObject({
    gp: 2,
    w: 1,
    delta: 50,
    without: { gp: 1, w: 0 },
  });
  expect(pair.against).toMatchObject({ gp: 1, w: 0 });
  expect(pair.other?.delta).toBe(-50);
  expect(commonMates(a, b)).toEqual([{ id: "c", x: 2, y: 2 }]);
  const filtered = scoped(l, events, "East", "1 v 3");
  expect(filtered.games).toHaveLength(1);
  expect(
    comparePair(filtered.lines[0], filtered.lines[1]).together?.delta,
  ).toBeNull();
  expect(scoped(l, events, "West", "2 v 2").lines).toHaveLength(0);
});
test("a corrected winner changes rivalries, groups and records without mutating the original", () => {
  const g = game(1, "abc", "de", true);
  const before = league([g]),
    after = league([{ ...g, winner_side: "B", version: 2 }]);
  expect(combinations(before, 3)![0].w).toBe(1);
  expect(combinations(after, 3)![0].w).toBe(0);
  expect(rivalries(after).map((p) => p.w)).toEqual(Array(6).fill(0));
  expect(before.lines[0].w).toBe(1);
});
