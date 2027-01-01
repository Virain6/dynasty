import { useState } from "react";
import { dayLabel, pretty, Panel } from "./BookingSheets";
import { collisions, stamp } from "./booking";
import { Warning } from "./Precision";
import { courtKey, recall } from "./courtStorage";
import { transition } from "./runActions";
import type { Screen } from "./useRuns";
import type { Booking } from "./domain";
export function BookingStatus({
  data,
  save,
  event: e,
  close,
}: Screen & { event: Booking; close: () => void }) {
  const [note, set] = useState(""),
    [error, report] = useState("");
  const restore = e.status === "cancelled",
    live = e.status === "in_progress",
    action = restore ? "Restore booking" : live ? "End run" : "Cancel run",
    start = stamp(e.starts_at);
  const blocked = recall(courtKey(data.group_id, e.id));
  const unsaved = blocked && blocked.phase !== "setup";
  const matches = restore
    ? collisions(
        data.events,
        e.id,
        e.starts_at,
        e.ends_at ?? "",
        e.location ?? "",
      )
    : [];
  async function submit() {
    const draft = recall(courtKey(data.group_id, e.id));
    if (draft && draft.phase !== "setup") {
      report("Unsaved game on this device. Resume and save or reset it first.");
      return;
    }
    if (restore && Date.parse(e.starts_at) <= Date.now()) {
      report("This date has passed. Duplicate the booking instead.");
      return;
    }
    if (
      await save({
        ...transition(
          e,
          restore ? "scheduled" : live ? "completed" : "cancelled",
        ),
        cancellation_note: note.trim() || null,
      })
    )
      close();
    else report("Could not confirm the change. Refresh and check the booking.");
  }
  return (
    <Panel title={action + "?"} close={close}>
      <h3>{e.title}</h3>
      <p>
        {dayLabel(start.date)} · {pretty(start)} · {e.location}
      </p>
      <p>
        {
          data.attendance.filter(
            (a) => a.event_id === e.id && a.status === "yes",
          ).length
        }{" "}
        going · {e.game_count} recorded games
      </p>
      {live ? (
        <p>
          Check all devices for unsaved games. Recorded results stay available.
        </p>
      ) : restore ? (
        <p>The existing roster and teams will be retained.</p>
      ) : (
        <>
          <p>
            The run stays in history with its attendance and teams. Only future
            bookings can be restored.
          </p>
          <label>
            Cancellation note (optional)
            <textarea value={note} onChange={(e) => set(e.target.value)} />
          </label>
        </>
      )}
      {matches.map(({ event, minutes }) => (
        <Warning key={event.id}>
          Conflict with {event.title} · {event.location} ·{" "}
          {pretty(stamp(event.starts_at))}{" "}
          {minutes > 0 && "· " + minutes + " min overlap"}
        </Warning>
      ))}
      {unsaved && (
        <Warning>
          Unsaved game on this device. Resume and save or reset it first.
        </Warning>
      )}
      {error && <Warning>{error}</Warning>}
      <button
        className={restore ? "action" : "pick danger"}
        disabled={!!unsaved}
        onClick={submit}
      >
        {matches.length ? "Restore anyway" : action}
      </button>
      <button className="pick" onClick={close}>
        {restore ? "Keep cancelled" : "Keep run"}
      </button>
    </Panel>
  );
}
