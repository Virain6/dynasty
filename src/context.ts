import { local, schedule, type Booking } from "./domain";
export function context(events: Booking[], now: number, preferred?: Booking) {
  const { next, previous } = schedule(events, now);
  const upcoming = next.find(
    (e) => e.status === "scheduled" && e.id !== preferred?.id,
  );
  const live = preferred ?? next.find((e) => e.status === "in_progress");
  const end = (e: Booking) => Date.parse(e.ends_at ?? e.starts_at);
  const last = previous
    .filter((e) => e.status === "completed" && Date.parse(e.starts_at) <= now)
    .sort((a, b) => end(b) - end(a))[0];
  const today = local(new Date(now).toISOString()).slice(0, 10);
  const dayOf = upcoming && local(upcoming.starts_at).startsWith(today);
  const recent = last && now - Math.min(now, end(last)) <= 48 * 3600000;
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
