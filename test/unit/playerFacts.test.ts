import { expect, test } from "vitest";
import { analyze, type Result } from "../../src/stats/analytics";
import {
  milestones,
  matchups,
  recentRuns,
  comparePair,
} from "../../src/stats/playerFacts";
function fixture(winners: string, archive = -1) {
  const games: Result[] = Array.from(winners, (side, i) => ({
    id: String(i + 1),
    event_id: "r",
    sequence: i + 1,
    version: 1,
    a: ["a", i < 9 ? "b" : "c"],
    b: [i < 9 ? "c" : "b"],
    winner_side: side === "A" ? "A" : "B",
    score_a: null,
    score_b: null,
    archived_at: i === archive ? "now" : null,
  }));
  const league = analyze(
    {
      group_id: "g",
      events: [
        {
          id: "r",
          title: "Fixture",
          status: "completed",
          starts_at: "2033-02-05T00:00Z",
        },
      ],
      games,
      players: ["a", "b", "c"].map((id) => ({
        id,
        display_name: id === "a" ? "Renamed" : id,
        roster_type: id === "c" ? "guest" : "regular",
        archived_at: id === "b" ? "now" : null,
      })),
    },
    "g",
  );
  return league.lines;
}
test("career milestones link only to actual winning games and update after archival", () => {
  const history = fixture("B" + "A".repeat(100))[0];
  expect(milestones(history).map((m) => [m.n, m.at.game.id])).toEqual([
    [100, "101"],
    [50, "51"],
    [1, "2"],
  ]);
  expect(
    milestones(fixture("B" + "A".repeat(100), 1)[0]).map((m) => m.at.game.id),
  ).toEqual(["52", "3"]);
  expect(milestones(fixture("BBB")[0])).toEqual([]);
});
test("most wins and qualified rates differ, viewed from the selected player's side", () => {
  const [a, b] = fixture("ABABAABABAABAA");
  const withPlayer = matchups(a, false, 5),
    against = matchups(a, true, 5);
  expect(withPlayer.most[0]).toMatchObject({ id: "b", w: 5, l: 4 });
  expect(withPlayer.highest[0]).toMatchObject({ id: "c", rate: 0.8 });
  expect(against.most[0]).toMatchObject({ id: "c", w: 5, l: 4 });
  expect(against.highest[0].id).toBe("b");
  expect(against.closest[0].id).toBe("c");
  expect(matchups(a, true, 6).highest[0].id).toBe("c");
  expect(matchups(a, true, 10).highest).toEqual([]);
  const pair = comparePair(a, b);
  expect(pair.together?.without).toMatchObject({ w: 4, l: 1 });
  expect(pair.other?.without).toMatchObject({ w: 1, l: 4 });
  expect(pair.shared).toHaveLength(9);
  expect(pair.meetings).toHaveLength(5);
  expect(recentRuns(a)[0][1]).toMatchObject({ w: 9, l: 5 });
});
