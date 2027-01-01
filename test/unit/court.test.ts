import { expect, test } from "vitest";
import {
  setup,
  replacePlayer,
  participants,
  rotation,
  adjust,
  point,
  travel,
  scoreEvent,
  changeSlot,
  result,
  validation,
  matches,
} from "../../src/court";
import type { Play, Game } from "../../src/play";
import { analyze } from "../../src/stats/analytics";
const teams = [
  ["Jay", "Sam", "Leo", "Ben"],
  ["Eva", "Kim", "Max", "Ali"],
  ["Aman", "Kai", "Noah"],
];
const pool = teams.flat();
const play: Play = {
  revision: 1,
  teams,
  games: [],
  players: [],
  attendance: [],
};
const draft = () => setup(play, pool);
test("before tip-off only the replacement plays, afterward both count once including reentry", () => {
  const pre = replacePlayer(draft(), 0, "Jay", "Aman");
  expect(participants(pre)[0]).not.toContain("Jay");
  const sub = replacePlayer({ ...draft(), phase: "live" }, 0, "Jay", "Aman");
  expect(replacePlayer(sub, 1, "Eva", "Jay")).toBe(sub);
  const back = replacePlayer(sub, 0, "Aman", "Jay");
  expect(participants(back)[0]).toEqual([...teams[0], "Aman"]);
  const saved = result({ ...back, winner: "A" });
  const league = analyze(
    {
      group_id: "g",
      players: pool.map((id) => ({
        id,
        display_name: id,
        archived_at: null,
        roster_type: "regular",
      })),
      events: [
        {
          id: "e",
          status: "completed",
          title: "Test",
          starts_at: "2027-01-06T01:00Z",
        },
      ],
      games: [
        {
          ...saved,
          id: "one",
          sequence: 1,
          version: 1,
          event_id: "e",
          winner_side: "A",
        },
      ],
    },
    "g",
  );
  const line = (id: string) => league.lines.find((l) => l.person.id === id)!;
  expect(line("Jay").w).toBe(1);
  expect(line("Aman").w).toBe(1);
  expect(line("Jay").history[0].mates).toContain("Aman");
  expect(line("Eva").l).toBe(1);
  expect(league.lines.find((l) => l.person.id === "Noah")?.gp ?? 0).toBe(0);
  expect(teams[0]).toHaveLength(4);
});
test("suggest actual winner and longest waiting, reset borrowed players, respect archives and new draws", () => {
  const game = (a: number, b: number, sequence: number) =>
    ({
      source_team_a: a,
      source_team_b: b,
      source_soft_revision: 1,
      sequence,
      winner_side: "A",
    }) as Game;
  const first = game(1, 2, 1);
  const next = setup({ ...play, games: [first] }, pool);
  expect(next.sides).toEqual([teams[0], teams[2]]);
  const games = [
    first,
    game(3, 2, 2),
    { ...game(2, 1, 3), archived_at: "archived" },
  ];
  expect(rotation({ ...play, games }, pool)).toEqual([2, 0, 1]);
  expect(rotation({ ...play, games }, pool, false)).toEqual([0, 1, 2]);
  expect(rotation({ ...play, games, revision: 2 }, pool)).toEqual([0, 1, 2]);
  expect(rotation({ ...play, games }, pool.slice(0, 8))).toEqual([0, 1]);
});
test("no target, optional paired scores, no tie, duplicate result detected across reversed sides", () => {
  const d = { ...draft(), winner: "A" };
  expect(result(d).score_a).toBeNull();
  expect(validation({ ...d, scored: true, scores: ["5", "5"] })).toBeTruthy();
  const win = { ...d, scored: true, scores: ["1", "0"] };
  expect(result(win).score_a).toBe(1);
  expect(
    matches(win, {
      a: teams[1],
      b: teams[0],
      winner_side: "B",
      score_a: 0,
      score_b: 1,
    } as Game),
  ).toBe(true);
  expect(adjust(win, 0, "-1")).toBe(win);
  expect(adjust(win, 1, "2").undo.at(-1)).toEqual(["1", "0"]);
});
test("first live point records a shutout and undo restores an unscored game", () => {
  const d = point(draft(), 0, 2);
  expect(d.undo).toEqual([["", ""]]);
  expect(result({ ...d, scored: true, winner: "A" }).score_b).toBe(0);
});
test("matchup edits keep opposite pickups and reject overlapping teams", () => {
  const d = replacePlayer(draft(), 0, "", "Aman");
  expect(changeSlot(d, 1, 2, play, pool)).toBeUndefined();
  expect(changeSlot(d, 1, -1, play, pool)?.sides[0]).toEqual(d.sides[0]);
  expect(changeSlot(d, 1, 0, play, pool)?.sides).toEqual([
    d.sides[1],
    d.sides[0],
  ]);
});

test("local history preserves sides and browsing never edits results", () => {
  const first = point(draft(), 1, 3);
  const last = point(first, 0, 2);
  expect(scoreEvent(last, 0)).toEqual({ side: 1, delta: 3, after: ["0", "3"] });
  expect(scoreEvent({ ...last, reverse: true }, 1)).toEqual({
    side: 0,
    delta: 2,
    after: ["2", "3"],
  });
  const old = travel(last);
  expect(old.scores).toEqual(first.scores);
  expect(travel(old, true).scores).toEqual(last.scores);
  const branch = point(old, 1, 2);
  expect(travel(branch, true)).toBe(branch);
  expect(travel(travel(old)).scores).toEqual(["", ""]);
  expect(last.scores).toEqual(["2", "3"]);
});
