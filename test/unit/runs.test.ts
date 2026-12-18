import { expect, test } from "vitest";
import {
  instant,
  local,
  month,
  confirmed,
  repeated,
  schedule,
  search,
  type Booking,
  type Snapshot,
} from "../../src/domain";

test("Toronto midnight and summer dates round trip independently of device timezone", () => {
  expect(local("2026-07-01T03:59:00Z")).toBe("2026-06-30T23:59");
  expect(instant("2026-01-01T00:00", "")).toBe("2026-01-01T05:00:00Z");
});
test("spring gap is invalid and fall overlap requires an explicit choice", () => {
  expect(() => instant("2026-03-08T02:30", "")).toThrow(/does not exist/);
  const fall = "2026-11-01T01:30";
  expect(repeated(fall)).toBe(true);
  expect(() => instant(fall, "")).toThrow(/twice/);
  expect(instant(fall, "earlier")).toBe("2026-11-01T05:30:00Z");
  expect(instant(fall, "later")).toBe("2026-11-01T06:30:00Z");
});
test("calendar respects leap years and Sunday offsets", () => {
  expect(month("2024-02-15").days).toHaveLength(29);
  expect(month("2026-03-01").offset).toBe(0);
  expect(month("2026-12-30").next).toBe("2027-01-01");
});
test("active first, same day sorted, past descending, independent of input order", () => {
  const booking = (hour: number, status = "scheduled") =>
    ({
      starts_at: "2026-01-01T" + hour + ":00Z",
      id: String(hour),
      status,
    }) as Booking;
  const events = [
    booking(13),
    booking(10),
    booking(14, "in_progress"),
    booking(12),
    booking(11),
  ];
  const { next, previous } = schedule(events, Date.parse("2026-01-01T12:00Z"));
  expect(next.map((e) => e.id)).toEqual(["14", "12", "13"]);
  expect(previous.map((e) => e.id)).toEqual(["11", "10"]);
  expect(events[0].id).toBe("13");
});
test("only Yes counts, including historical confirmations after archive", () => {
  const data = {
    players: ["A", "A", "C", "D", "E"].map((display_name, i) => ({
      id: String(i),
      display_name,
      archived_at: i === 0 ? "past" : null,
    })),
    attendance: ["yes", "no", "maybe", "pending"].map((status, i) => ({
      event_id: "e",
      player_id: String(i),
      status,
    })),
  } as Snapshot;
  expect(search(data.players, " a ").map((p) => p.id)).toEqual(["1"]);
  expect(search(data.players, "a", true)).toHaveLength(2);
  expect(confirmed(data, "e").map((p) => p.id)).toEqual(["0"]);
  expect(confirmed(data, "other")).toHaveLength(0);
});
