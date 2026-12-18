import { test, expect } from "vitest";
import {
  sizes,
  distribute,
  changeTeams,
  differences,
  candidates,
  invalidResult,
} from "../../src/play";
import type { Snapshot } from "../../src/domain";
test("complete fill first partitions and explicit options", () => {
  for (const [n, parts] of [
    [0, []],
    [1, []],
    [2, [1, 1]],
    [4, [2, 2]],
    [8, [4, 4]],
    [9, [4, 4, 1]],
    [10, [4, 4, 2]],
    [11, [4, 4, 3]],
    [13, [4, 4, 4, 1]],
    [14, [4, 4, 4, 2]],
  ] as const)
    expect(sizes(n, 4)).toEqual(parts);
  expect(sizes(13, 4, undefined, true)).toEqual([4, 3, 3, 3]);
  expect(sizes(11, 4, 2)).toEqual([6, 5]);
  expect(sizes(7, 3)).toEqual([3, 3, 1]);
  for (const count of [0, 1, 1.5, 12, NaN])
    expect(sizes(11, 4, count)).toEqual([]);
  expect(() => distribute(["a", "a"], [1, 1])).toThrow();
});
test("uniform index rejection and all permutations for three players", () => {
  const pool = ["a", "b", "c"];
  const outcomes = new Set();
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const draws = [2 ** 32 - 1, i, j];
      outcomes.add(
        distribute(pool, [2, 1], () => draws.shift()!)
          .flat()
          .join(""),
      );
      expect(draws).toHaveLength(0);
    }
  expect(outcomes.size).toBe(6);
  expect(pool).toEqual(["a", "b", "c"]);
});
test("manual moves, swaps, changes and substitute order", () => {
  const teams = [["a", "b"], ["c"]];
  expect(changeTeams(teams, "a", 1)).toEqual([["b"], ["c", "a"]]);
  expect(changeTeams(teams, "a", "c")).toEqual([["c", "b"], ["a"]]);
  expect(differences(teams, ["c", "b", "d"])).toEqual({
    added: ["d"],
    removed: ["a"],
    stale: true,
  });
  const data = {
    players: ["a", "b", "c", "d"].map((id) => ({ id, display_name: id })),
  } as Snapshot;
  expect(
    candidates(data, "", ["b", "c"], ["c"], ["d"]).map((p) => p.id),
  ).toEqual(["c", "b", "a"]);
});
test("actual sides and optional paired whole scores", () => {
  for (const [x, y] of [
    ["1", ""],
    ["1", "1"],
    ["1", "2"],
    ["-1", "0"],
    ["2.5", "0"],
    ["2147483648", "0"],
  ])
    expect(invalidResult(["a"], ["b"], "A", x, y)).toBeTruthy();
  for (const [x, y] of [
    ["", ""],
    ["11", "0"],
  ])
    expect(invalidResult(["a", "c"], ["b"], "A", x, y)).toBe("");
  expect(invalidResult(["a"], ["a"], "A", "", "")).toBeTruthy();
  expect(invalidResult([], ["b"], "A", "", "")).toBeTruthy();
  expect(invalidResult(["a"], ["b"], "", "", "")).toBeTruthy();
});
