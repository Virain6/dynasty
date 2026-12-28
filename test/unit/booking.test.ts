import { test, expect } from "vitest";
import { conflict, stamp, shifted, suggestion, asISO } from "../../src/booking";
import type { Booking } from "../../src/domain";
const event = (id: string, start: string) =>
  ({
    id,
    status: "completed",
    starts_at: start,
    ends_at: new Date(Date.parse(start) + 7200000).toISOString(),
    location: "North Gym",
  }) as Booking;
const first = event("a", "2027-01-06T00:30Z"),
  second = event("b", "2027-01-13T00:30Z");
test("repeat suggestions require two past bookings matching Toronto weekday, start and venue", () => {
  const now = Date.parse("2027-01-16T00:00Z");
  expect(suggestion([first, second], "2027-01-19", now)).toBe(second);
  expect(
    suggestion([first, { ...second, status: "cancelled" }], "2027-01-19", now),
  ).toBeUndefined();
  expect(suggestion([first, second], "2027-01-20", now)).toBeUndefined();
});
test("overlaps are advisory, exclude self and respect adjacent boundaries", () => {
  expect(conflict([first], undefined, first.starts_at, "", " NORTH GYM ")).toBe(
    "Possible duplicate",
  );
  expect(
    conflict([first], "a", first.starts_at, "", "North Gym"),
  ).toBeUndefined();
  expect(conflict([first], undefined, first.ends_at!, "", "")).toBeUndefined();
  expect(conflict([first], undefined, "2027-01-06T01:00Z", "", "")).toBe(
    "Overlapping run",
  );
});
test("preserve elapsed duration through Toronto daylight saving and overnight changes", () => {
  const end = shifted(stamp("2027-03-14T06:30Z"), 7200000)!;
  expect(end.time).toBe("04:30");
  expect(Date.parse(asISO(end))).toBe(Date.parse("2027-03-14T08:30Z"));
  expect(shifted(stamp("2027-01-06T04:30Z"), 7200000)?.date).toBe("2027-01-06");
});
