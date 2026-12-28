import { test, expect } from "vitest";
import { teamName, redraw, sizes, distribute } from "../../src/play";
test("stable slot names extend beyond the six themed teams", () => {
  expect(Array.from({ length: 7 }, (_, i) => teamName(i))).toEqual([
    "Pine",
    "Lake",
    "Ridge",
    "Peak",
    "Dawn",
    "River",
    "Team 7",
  ]);
});
test("reshuffling protects a whole team and individual players without changing original lineups", () => {
  for (let n = 9; n <= 40; n++) {
    const pool = Array.from({ length: n }, (_, i) => String(i));
    const teams = distribute(pool, sizes(n, 4));
    const before = structuredClone(teams);
    const next = redraw(
      pool,
      sizes(n, 4, undefined, true),
      teams,
      { teams: [0], players: ["7"] },
      () => 0,
    );
    expect(next[0]).toEqual(before[0]);
    expect(next[1]).toContain("7");
    expect(next.flat().sort()).toEqual([...pool].sort());
    expect(next.every((t) => t.length)).toBe(true);
    expect(teams).toEqual(before);
  }
});
test("departed or incompatible locked players require review", () => {
  const teams = [["a", "b"], ["c"], ["d"]];
  expect(() =>
    redraw(["a", "c", "d"], [1, 1, 1], teams, { players: ["b"], teams: [] }),
  ).toThrow(/Unlock/);
  expect(() =>
    redraw(teams.flat(), [2, 2], teams, { players: [], teams: [2] }),
  ).toThrow(/Unlock/);
  expect(() =>
    redraw([...teams.flat(), "e"], [2, 2, 1], teams, {
      players: [],
      teams: [0, 1, 2],
    }),
  ).toThrow(/Unlock/);
});
