import { Temporal } from "@js-temporal/polyfill";
import { instant, local, type Booking } from "./domain";

export function suggestion(events: Booking[], day: string, now: number) {
  const weekday = Temporal.PlainDate.from(day).dayOfWeek;
  const recent = events
    .filter(
      (e) =>
        e.status !== "cancelled" &&
        Date.parse(e.starts_at) < now &&
        Temporal.PlainDateTime.from(local(e.starts_at)).dayOfWeek === weekday,
    )
    .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  const key = (e: Booking) =>
    JSON.stringify([e.location, local(e.starts_at).slice(11)]);
  const count = new Map<string, number>();
  for (const e of recent) {
    const k = key(e);
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  return recent.find((e) => (count.get(key(e)) ?? 0) > 1);
}
export function conflict(
  events: Booking[],
  id: string | undefined,
  start: string,
  end: string,
  location: string,
) {
  const a = Date.parse(start),
    b = end ? Date.parse(end) : a + 1;
  let overlap = false;
  for (const e of events) {
    if (e.id === id || e.status === "cancelled") continue;
    const c = Date.parse(e.starts_at),
      d = e.ends_at ? Date.parse(e.ends_at) : c + 1;
    if (
      a === c &&
      (e.location ?? "").trim().toLowerCase() === location.trim().toLowerCase()
    )
      return "Possible duplicate";
    if (a < d && c < b) overlap = true;
  }
  if (overlap) return "Overlapping run";
}
export type Stamp = { date: string; time: string; occurrence: string };
export function stamp(iso?: string | null): Stamp {
  if (!iso) return { date: "", time: "", occurrence: "" };
  const wall = local(iso);
  return {
    date: wall.slice(0, 10),
    time: wall.slice(11),
    occurrence:
      Date.parse(iso) === Date.parse(instant(wall, "later"))
        ? "later"
        : "earlier",
  };
}
export function asISO(s: Stamp) {
  return instant(s.date + "T" + s.time, s.occurrence);
}
export function millis(s: Stamp) {
  try {
    return Date.parse(asISO(s));
  } catch {
    return NaN;
  }
}
export function shifted(s: Stamp, duration: number) {
  const start = millis(s);
  return Number.isFinite(start) && duration > 0
    ? stamp(new Date(start + duration).toISOString())
    : undefined;
}

export function duplicateDate(source: Booking, today: string, now: number) {
  const original = stamp(source.starts_at),
    date = Temporal.PlainDate.from(today);
  const delta =
    (Temporal.PlainDate.from(original.date).dayOfWeek - date.dayOfWeek + 7) % 7;
  const next = date.add({ days: delta });
  return delta ||
    millis({ ...original, date: today, occurrence: "earlier" }) > now
    ? next.toString()
    : next.add({ days: 7 }).toString();
}
export function collisions(
  events: Booking[],
  id: string | undefined,
  start: string,
  end: string,
  venue: string,
) {
  return events
    .flatMap((event) => {
      const title = conflict([event], id, start, end, venue);
      if (!title) return [];
      const overlap =
        end && event.ends_at
          ? Math.min(Date.parse(end), Date.parse(event.ends_at)) -
            Math.max(Date.parse(start), Date.parse(event.starts_at))
          : 0;
      return [{ event, title, minutes: overlap / 60000 }];
    })
    .sort((a, b) => b.title.localeCompare(a.title));
}
export function calendarDays(date: Temporal.PlainDate, expanded: boolean) {
  const first = expanded ? date.with({ day: 1 }) : date;
  const start = first.subtract({ days: first.dayOfWeek - 1 });
  const count = expanded
    ? Math.max(35, Math.ceil((first.dayOfWeek - 1 + first.daysInMonth) / 7) * 7)
    : 7;
  return Array.from({ length: count }, (_, i) => start.add({ days: i }));
}
