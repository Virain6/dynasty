import { Temporal } from "@js-temporal/polyfill";
import type { PlayerRow, BookingRow, AttendanceRow } from "./rows";
export const zone = "America/Toronto";
export const statuses = {
  scheduled: "Scheduled",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};
export const answers = {
  pending: "Unanswered",
  yes: "Yes",
  maybe: "Maybe",
  no: "No",
};
export type Player = PlayerRow & { roster_type: "guest" | "regular" };
export type Booking = Omit<BookingRow, "cancellation_note" | "live_generation"> & {
  live_generation?: string | null;
  cancellation_note?: string | null;
  game_count: number;
  status: keyof typeof statuses;
};
export type Attendance = Omit<AttendanceRow, "removed_at"> & {
  removed_at?: string | null;
  status: keyof typeof answers;
};
export type Snapshot = {
  group_id: string;
  players: Player[];
  events: Booking[];
  attendance: Attendance[];
};
type Version = { id?: string; version: number };
export type Change = Version &
  (
    | {
        op: "player";
        display_name: string;
        roster_type: Player["roster_type"];
        archived: boolean;
        response?: Attendance["status"];
        event_id?: string;
      }
    | ({ op: "event"; cancellation_note?: string | null } & Pick<
        Booking,
        | "title"
        | "starts_at"
        | "ends_at"
        | "status"
        | "location"
        | "notes"
        | "target_team_size"
      >)
    | { op: "remove"; id: string; event_id: string }
    | { op: "rsvp"; id: string; event_id: string; status: Attendance["status"] }
  );
export const today = () => Temporal.Now.plainDateISO(zone).toString();
export const local = (iso: string) =>
  Temporal.Instant.from(iso)
    .toZonedDateTimeISO(zone)
    .toPlainDateTime()
    .toString({ smallestUnit: "minute" });
export function instant(value: string, occurrence: string) {
  const wall = Temporal.PlainDateTime.from(value);
  const first = wall.toZonedDateTime(zone, { disambiguation: "earlier" });
  const last = wall.toZonedDateTime(zone, { disambiguation: "later" });
  if (!first.toPlainDateTime().equals(wall))
    throw Error("This time does not exist in Toronto. Choose another time.");
  if (!first.equals(last) && !occurrence)
    throw Error(
      "This time occurs twice. Choose the first or second occurrence.",
    );
  return (occurrence === "later" ? last : first).toInstant().toString();
}
export function repeated(value: string) {
  if (!value) return false;
  try {
    instant(value, "");
    return false;
  } catch {
    try {
      instant(value, "later");
      return true;
    } catch {
      return false;
    }
  }
}
export function month(value: string) {
  const first = Temporal.PlainDate.from(value).with({ day: 1 });
  return {
    title: first.toLocaleString("en-CA", { month: "long", year: "numeric" }),
    previous: first.subtract({ months: 1 }).toString(),
    next: first.add({ months: 1 }).toString(),
    offset: first.dayOfWeek % 7,
    days: Array.from({ length: first.daysInMonth }, (_, i) =>
      first.add({ days: i }).toString(),
    ),
  };
}
export function schedule(events: Booking[], now = Date.now()) {
  const ordered = [...events].sort(
    (a, b) =>
      Date.parse(a.starts_at) - Date.parse(b.starts_at) ||
      a.id.localeCompare(b.id),
  );
  const upcoming = (e: Booking) =>
    e.status === "in_progress" ||
    (e.status === "scheduled" && Date.parse(e.starts_at) >= now);
  return {
    next: ordered
      .filter(upcoming)
      .sort(
        (a, b) =>
          Number(b.status === "in_progress") -
          Number(a.status === "in_progress"),
      ),
    previous: ordered.filter((e) => !upcoming(e)).reverse(),
  };
}
export function search(
  players: Player[],
  term: string,
  includeArchived = false,
) {
  return players
    .filter(
      (p) =>
        (includeArchived || !p.archived_at) &&
        p.display_name.toLowerCase().includes(term.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        a.display_name.localeCompare(b.display_name) ||
        a.id.localeCompare(b.id),
    );
}
export function confirmed(data: Snapshot, event: string) {
  const ids = new Set(
    data.attendance
      .filter((a) => a.event_id === event && a.status === "yes")
      .map((a) => a.player_id),
  );
  return data.players.filter((p) => ids.has(p.id));
}
