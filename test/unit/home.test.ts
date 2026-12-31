import { expect, test } from "vitest";
import { nextBooking, preview, context } from "../../src/context";
import { analyze, type Result } from "../../src/stats/analytics";
import { sampleFor, insights, seasonLeaders } from "../../src/homeStats";
import type { Booking } from "../../src/domain";
function run(start: string, status = "completed") {
  return {
    id: start,
    title: "Open gym",
    status,
    location: "North",
    starts_at: start,
    ends_at: new Date(Date.parse(start) + 7200000).toISOString(),
  } as Booking;
}
test("Toronto dates govern relative labels, inclusive start and overdue priority", () => {
  const now = Date.parse("2027-01-05T17:00Z");
  expect(preview(run("2027-01-06T21:00Z"), now).title).toBe("Tomorrow");
  expect(preview(run("2027-01-12T21:00Z"), now).title).toBe("Tuesday");
  expect(preview(run("2027-01-13T21:00Z"), now).title).toBe("Jan 13");
  const e = run("2027-01-05T22:00Z", "scheduled");
  expect(preview(e, now).title).toBe("Tonight");
  const cutoff = Date.parse(e.starts_at) - 1800000;
  expect(preview(e, cutoff - 1).start).toBe(false);
  expect(preview(e, cutoff).start).toBe(true);
  expect(context([run("2027-01-05T11:00Z"), e], cutoff + 3600000).dayOf).toBe(
    true,
  );
  expect(context([{ ...e, status: "cancelled" }], now).event).toBeUndefined();
});
test("repeat venue and weekday require a real unambiguous next Toronto wall time and duration", () => {
  const now = Date.parse("2027-03-11T12:00Z");
  const events = [run("2027-02-28T07:30Z"), run("2027-03-07T07:30Z")];
  expect(nextBooking(events.slice(1), now)).toBeUndefined();
  expect(nextBooking(events, now)).toEqual({
    date: "2027-03-21",
    venue: "North",
    time: Date.parse("2027-03-21T06:30Z"),
    duration: 120,
  });
  expect(
    nextBooking(
      [run("2027-10-24T05:30Z"), run("2027-10-31T05:30Z")],
      Date.parse("2027-11-01T10:00Z"),
    )?.date,
  ).toBe("2027-11-14");
});
test("run windows, unscored results, credited substitutes, cutoff ties and revisions", () => {
  const events = Array.from({ length: 12 }, (_, i) =>
    run("2027-01-" + String(i + 1).padStart(2, "0") + "T18:00Z"),
  );
  const players = "abcdefghi".split("").map((id) => ({
    id,
    display_name: id,
    archived_at: null,
    roster_type: "regular" as const,
  }));
  const games: Result[] = events.flatMap((e) =>
    [1, 2].map((sequence) => ({
      event_id: e.id,
      id: e.id + sequence,
      version: 1,
      sequence,
      winner_side: "A",
      a: ["a", "b", "c", "d", "e", "f"],
      b: ["g", "h"],
      score_a: sequence === 1 ? 11 : null,
      score_b: sequence === 1 ? 8 : null,
    })),
  );
  const source = () => analyze({ events, players, games, group_id: "g" }, "g");
  const now = Date.parse("2027-01-13T19:30Z");
  const sample = sampleFor(source(), events, now, "Last 10");
  expect(sample).toMatchObject({ players: 8, runs: 10 });
  expect(sample.games.length).toBe(20);
  expect(sampleFor(source(), events, now, "Last run").games).toHaveLength(2);
  expect(sampleFor(source(), events, now, "All time").games).toHaveLength(24);
  expect(
    sampleFor(source(), events, now + 366 * 86400000, "Season").games,
  ).toHaveLength(0);
  expect(insights(source(), sample.games)[0]).toMatchObject({
    value: "100%",
    detail: "10 of 10 scored games",
  });
  expect(
    insights(
      source(),
      sample.games.filter((g) => g.score_a === null),
    ).some((s) => s.label.includes("margin")),
  ).toBe(false);
  expect(seasonLeaders(source(), sample.season, 10)).toHaveLength(6);
  expect(insights(source(), sample.games, true)[0].detail).toContain(
    "a, b, c, d, e, f",
  );
  games[22].winner_side = "B";
  games[22].score_b = 17;
  const current = () =>
    insights(source(), sampleFor(source(), events, now, "Last 10").games)[0]
      .detail;
  expect(current()).toBe("9 of 10 scored games");
  games[22].archived_at = "2027";
  expect(current()).toBe("9 of 9 scored games");
  games[22].archived_at = null;
  expect(current()).toBe("9 of 10 scored games");
});
