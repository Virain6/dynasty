import { expect, test } from "vitest";
import { duplicateDate, collisions, stamp } from "../../src/booking";
import { move } from "../../src/BookingSheets";
import { groupPlayers } from "../../src/Attendance";
import { analyze, relationships, type Result } from "../../src/stats/analytics";
import { milestones } from "../../src/stats/playerFacts";
import type { Booking, Snapshot } from "../../src/domain";
const original = {
  id: "r",
  starts_at: "2027-01-13T00:30Z",
  ends_at: "2027-01-13T02:30Z",
  location: "North Gym",
  status: "scheduled",
} as Booking;
test("next Toronto weekday, duplicate precedence, missing ends and self-exclusion", () => {
  expect(
    duplicateDate(original, "2027-01-12", Date.parse("2027-01-13T00:29Z")),
  ).toBe("2027-01-12");
  expect(
    duplicateDate(original, "2027-01-12", Date.parse(original.starts_at)),
  ).toBe("2027-01-19");
  expect(
    collisions([original], "r", original.starts_at, "", "North Gym"),
  ).toHaveLength(0);
  expect(
    collisions([original], undefined, original.starts_at, "", " north gym ")[0],
  ).toMatchObject({ minutes: 0, title: "Possible duplicate" });
  expect(
    collisions(
      [original],
      undefined,
      "2027-01-13T01:00Z",
      "2027-01-13T03:00Z",
      "Other",
    )[0].minutes,
  ).toBe(90);
  expect(
    collisions(
      [{ ...original, status: "cancelled" }],
      undefined,
      original.starts_at,
      "",
      "North Gym",
    ),
  ).toHaveLength(0);
});
test("time draft preserves elapsed minutes over both DST changes and absent ends", () => {
  expect(move(stamp("2027-03-14T06:30Z"), 60).end.time).toBe("03:30");
  expect(move(stamp("2027-11-07T05:30Z"), 60).end.occurrence).toBe("later");
  expect(move(stamp("2027-01-01T04:30Z"), 90).end.date).toBe("2027-01-01");
  expect(move(stamp(original.starts_at), 0).end).toEqual(stamp());
});
const players = ["A", "B", "C", "D"].map((id) => ({
  id,
  display_name: id,
  roster_type: "regular" as const,
  archived_at: null,
}));
test("an explicit pending row is distinct from a removed or never added player", () => {
  const snapshot = {
    players,
    attendance: [
      { player_id: "A", event_id: "r", status: "pending" },
      { player_id: "B", event_id: "r", status: "pending", removed_at: "2027" },
      { player_id: "C", event_id: "r", status: "yes" },
    ],
  } as Snapshot;
  expect(groupPlayers(snapshot, "r").pending.map((p) => p.id)).toEqual(["A"]);
  expect(groupPlayers(snapshot, "r").yes.map((p) => p.id)).toEqual(["C"]);
});
// Assessment only. Project what the server would return, without a deletion endpoint.
test("Option D snapshot simulation removes whole runs and restores once without reviving archived results", () => {
  const events = ["a", "b"].map((id, i) => ({
    id,
    status: "completed" as const,
    title: id,
    starts_at: "2027-01-0" + (i + 1) + "T19:00Z",
  }));
  const games: Result[] = Array.from({ length: 52 }, (_, i) => ({
    id: String(i),
    event_id: i < 49 ? "a" : "b",
    sequence: i + 1,
    version: 1,
    a: ["A", "B"],
    b: ["C", "D"],
    winner_side: i === 51 ? "B" : "A",
    score_a: null,
    score_b: null,
    archived_at: i === 51 ? "archived" : null,
  }));
  function project(show: boolean) {
    const eligible = events.filter((e) => show || e.id !== "b");
    const league = analyze(
      {
        group_id: "g",
        players,
        events: eligible,
        games: games.filter((g) => eligible.some((e) => e.id === g.event_id)),
      },
      "g",
    );
    const line = league.lines.find((l) => l.id === "A")!;
    return {
      gp: league.games.length,
      w: line.w,
      streak: line.streak,
      best: line.best,
      pair: relationships(line, false)[0].w,
      team: league.games.filter(
        (g) => g.event_id === "b" && g.winner_side === "A",
      ).length,
      earned: milestones(line).map((m) => m.n),
    };
  }
  const before = project(true);
  expect(before).toEqual({
    gp: 51,
    w: 51,
    streak: 51,
    best: 51,
    pair: 51,
    team: 2,
    earned: [50, 1],
  });
  expect(project(false)).toEqual({
    gp: 49,
    w: 49,
    streak: 49,
    best: 49,
    pair: 49,
    team: 0,
    earned: [1],
  });
  expect(project(true)).toEqual(before);
  expect(games[51].archived_at).toBeTruthy();
});
import { transition } from "../../src/runActions";
test("status transitions preserve PostgREST timestamps in the accepted UTC wire format", () => {
  for (const status of [
    "in_progress",
    "completed",
    "scheduled",
    "cancelled",
  ] as const) {
    const command = transition(
      {
        ...original,
        starts_at: "2027-01-12T19:30:00-05:00",
        ends_at: "2027-01-13T02:30:00+00:00",
      },
      status,
    );
    expect(command).toMatchObject({
      status,
      starts_at: "2027-01-13T00:30:00Z",
      ends_at: "2027-01-13T02:30:00Z",
    });
  }
});
