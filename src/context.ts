import { Temporal } from "@js-temporal/polyfill";
import { local, type Booking } from "./domain";
import { millis, stamp, suggestion } from "./booking";
const day = (iso: string) => local(iso).slice(0, 10);
export const completion = (e: Booking) => Date.parse(e.ends_at ?? e.starts_at);
export function completed(events: Booking[], now: number) {
  return events
    .filter((e) => e.status === "completed" && Date.parse(e.starts_at) <= now)
    .sort((a, b) => completion(b) - completion(a) || a.id.localeCompare(b.id));
}
export function context(events: Booking[], now: number, preferred?: Booking) {
  const today = day(new Date(now).toISOString());
  const ordered = [...events].sort(
    (a, b) =>
      Date.parse(a.starts_at) - Date.parse(b.starts_at) ||
      a.id.localeCompare(b.id),
  );
  const live = preferred ?? ordered.find((e) => e.status === "in_progress");
  const upcoming = ordered.find(
    (e) =>
      e.status === "scheduled" &&
      day(e.starts_at) >= today &&
      e.id !== live?.id,
  );
  const last = completed(events, now)[0];
  const dayOf = !!upcoming && day(upcoming.starts_at) === today;
  const recent = last && now - completion(last) <= 48 * 3600000;
  const event = live ?? (dayOf ? upcoming : recent ? last : upcoming);
  return {
    event,
    last,
    upcoming,
    live,
    dayOf: !live && dayOf,
    recap: !!event && event === last,
  };
}
export function preview(e: Booking, now: number) {
  const date = Temporal.PlainDate.from(day(e.starts_at));
  const distance = Temporal.PlainDate.from(
    day(new Date(now).toISOString()),
  ).until(date).days;
  const title =
    distance === 0
      ? local(e.starts_at).slice(11) >= "17:00"
        ? "Tonight"
        : "Today"
      : distance === 1
        ? "Tomorrow"
        : date.toLocaleString(
            "en-US",
            distance <= 7
              ? { weekday: "long" }
              : { month: "short", day: "numeric" },
          );
  const minutes = Math.ceil((Date.parse(e.starts_at) - now) / 60000);
  return { title, minutes, start: minutes <= 30 && distance >= 0 };
}
export function nextBooking(events: Booking[], now: number) {
  const first = Temporal.PlainDate.from(day(new Date(now).toISOString()));
  const history = completed(events, now);
  for (let i = 0; i <= 14; i++) {
    const date = first.add({ days: i }).toString();
    const match = suggestion(history, date, now);
    if (!match?.location?.trim() || !match.ends_at) continue;
    const duration =
      (Date.parse(match.ends_at) - Date.parse(match.starts_at)) / 60000;
    const time = millis({ ...stamp(match.starts_at), date, occurrence: "" });
    if (time > now && duration > 0)
      return { date, time, duration, venue: match.location };
  }
}
