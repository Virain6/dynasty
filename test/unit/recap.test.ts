import { expect, test } from "vitest";
import { summarizeRun, shareRows, sharePages } from "../../src/recap";
import type { Booking, Player } from "../../src/domain";
import type { Game, Play } from "../../src/play";
const event = {
  id: "run",
  title: "Fixture",
  group_id: "group",
  starts_at: "2026-01-07T00:00Z",
  status: "completed",
} as Booking;
const players = "abcdefgh".split("").map(
  (id) =>
    ({
      id,
      display_name: id,
      group_id: "group",
      roster_type: id === "b" ? "guest" : "regular",
      archived_at: id === "a" ? "2026" : null,
    }) as Player,
);
const base = {
  id: "one",
  group_id: "group",
  event_id: event.id,
  sequence: 1,
  version: 1,
  source_team_a: 1,
  source_team_b: 2,
  source_soft_revision: 1,
  winner_side: "A",
  score_a: null,
  score_b: null,
  a: ["a", "b"],
  b: ["c", "d"],
  archived_at: null,
} as Game;
const recap = (games: Game[]) =>
  summarizeRun(
    {
      games,
      players,
      teams: [["h"], ["g"]],
      revision: 3,
      attendance: [],
    } satisfies Play,
    event,
    "group",
  );
test("recap uses actual IDs, separates reshuffles and includes tied guests at fifth", () => {
  const s = recap([
    base,
    {
      ...base,
      id: "two",
      sequence: 2,
      a: ["e", "f"],
      b: ["g", "h"],
      source_soft_revision: 2,
      score_a: 1,
      score_b: 0,
    },
  ]);
  expect(s.top.map((p) => p.rank)).toEqual([1, 1, 1, 1, 5, 5, 5, 5]);
  expect(s.leaders.map((p) => p.id)).toEqual(["a", "b", "e", "f"]);
  expect(s.records.map((r) => r.name)).toEqual([
    "Pine · draw 1",
    "Lake · draw 1",
    "Pine · draw 2",
    "Lake · draw 2",
  ]);
  expect(s.closest.game.id).toBe("two");
  expect(s.board[0].scored).toBe(0);
});
test("correct, archive and restore recalculate counts, order, streaks and team results", () => {
  const second = { ...base, id: "two", sequence: 2 };
  const correction = { ...second, winner_side: "B" as const, version: 2 };
  const archive = { ...correction, archived_at: "2026", version: 3 };
  const restore = { ...archive, archived_at: null, version: 4 };
  for (const [g, rank, w, l, streak] of [
    [second, 3, 0, 2, -2],
    [correction, 1, 1, 1, 1],
    [archive, 3, 0, 1, -1],
    [restore, 1, 1, 1, 1],
  ] as const) {
    const s = recap([g, base]);
    expect(s.count).toBe(w + l);
    expect(s.board.find((p) => p.id === "c")).toMatchObject({
      rank,
      w,
      l,
      streak,
      scored: 0,
    });
    expect(s.records[1]).toMatchObject({ w, l });
    expect(s.closest).toBeUndefined();
  }
  expect(recap([archive]).count).toBe(0);
});
test("custom sides produce no artificial team record and bad results fail closed", () => {
  expect(
    recap([
      {
        ...base,
        source_team_a: null,
        source_team_b: null,
        source_soft_revision: null,
      },
    ]).records,
  ).toEqual([]);
  for (const patch of [
    { event_id: "elsewhere" },
    { group_id: "elsewhere" },
    { score_a: 1 },
    { b: ["a"] },
  ])
    expect(() => recap([{ ...base, ...patch }])).toThrow();
});

test("continuations preserve all tied leaders, record rows and competition ranks", () => {
  const s = recap([
    {
      ...base,
      a: ["a", "b", "c", "d", "e", "f", "g"],
      b: ["h"],
      source_team_a: null,
      source_team_b: null,
    },
  ]);
  expect(sharePages(s, "Run summary")).toBe(3);
  expect(sharePages(s, "Top five")).toBe(2);
  expect(sharePages(s, "Player performance")).toBe(1);
  const pages = [0, 1, 2].map((n) => shareRows(s, n));
  expect(pages.flatMap((p) => p.records.map((r) => r.name))).toEqual(
    s.board.map((l) => l.name),
  );
  expect(pages.flatMap((p) => p.leaders.map((l) => [l.id, l.rank]))).toEqual(
    s.board.slice(0, 7).map((l) => [l.id, 1]),
  );
  expect(pages.flatMap((p) => p.top)).toEqual(s.leaders);
});
