import { test, expect } from "vitest";
import type { Booking } from "../../src/domain";
import { context } from "../../src/context";
const event = (starts_at: string, status: Booking["status"] = "scheduled") =>
  ({ id: starts_at, starts_at, status }) as Booking;
test("Toronto midnight changes next to game day over a recap, live takes priority", () => {
  const now = Date.parse("2027-01-05T05:00Z");
  const next = event("2027-01-06T01:00Z"),
    last = event("2027-01-05T03:00Z", "completed"),
    live = event("2027-01-05T04:00Z", "in_progress");
  expect(context([next, last], now - 1).event).toBe(last);
  expect(context([next, last], now).dayOf).toBe(true);
  expect(context([next, last, live], now).event).toBe(live);
});
test("48 hours inclusive from end, cancelled or overdue bookings never become live", () => {
  const last = {
    ...event("2027-01-01T01:00Z", "completed"),
    ends_at: "2027-01-01T03:00Z",
  };
  const now = Date.parse(last.ends_at) + 48 * 3600000;
  const events = [
    last,
    event("2027-01-02T01:00Z"),
    event("2027-01-04T01:00Z", "cancelled"),
  ];
  expect(context(events, now).recap).toBe(true);
  expect(context(events, now + 1).event).toBeUndefined();
  expect(context([], now).event).toBeUndefined();
});
