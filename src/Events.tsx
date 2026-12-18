import { EventPlay } from "./EventPlay";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  instant,
  local,
  month,
  confirmed,
  repeated,
  schedule,
  statuses,
  today,
  zone,
  type Booking,
  type Snapshot,
} from "./domain";
import type { Screen } from "./useRuns";
import { AttendancePanel } from "./Players";
const format = new Intl.DateTimeFormat("en-CA", {
  timeZone: zone,
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});
function Summary({ event: e }: { event: Booking }) {
  return (
    <>
      <h3>{e.title}</h3>
      <p>{format.format(new Date(e.starts_at))}</p>
      {e.ends_at && <p>Until {format.format(new Date(e.ends_at))}</p>}
      <p>
        {statuses[e.status]}
        {e.location ? " · " + e.location : ""}
      </p>
    </>
  );
}
function Calendar({
  date,
  setDate,
  events,
}: {
  date: string;
  setDate: (value: string) => void;
  events: Booking[];
}) {
  const grid = month(date);
  const booked = new Set(events.map((e) => local(e.starts_at).slice(0, 10)));
  return (
    <section>
      <div className="row">
        <button
          aria-label="Previous month"
          onClick={() => setDate(grid.previous)}
        >
          ‹
        </button>
        <h2>{grid.title}</h2>
        <button aria-label="Next month" onClick={() => setDate(grid.next)}>
          ›
        </button>
      </div>
      <div className="calendar">
        {"SMTWTFS".split("").map((d, i) => (
          <span key={i}>{d}</span>
        ))}
        {grid.days.map((day, i) => (
          <button
            key={day}
            aria-label={day + (booked.has(day) ? ", has events" : "")}
            aria-pressed={day === date}
            style={i === 0 ? { gridColumnStart: grid.offset + 1 } : undefined}
            onClick={() => setDate(day)}
          >
            {i + 1}
            <small>{booked.has(day) ? "•" : ""}</small>
          </button>
        ))}
      </div>
      <button onClick={() => setDate(today())}>Today</button>
    </section>
  );
}
export function Schedule({
  data,
  calendar = false,
}: {
  data: Snapshot;
  calendar?: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const date = params.get("day") || today();
  let selected = today();
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      month(date);
      selected = date;
    }
  } catch {
    /* Invalid links use today. */
  }
  const { next, previous } = schedule(data.events);
  function list(title: string, events: Booking[], empty: string) {
    return (
      <section>
        <h2>{title}</h2>
        {!events.length && <p>{empty}</p>}
        {events.map((e) => (
          <Link className="item" key={e.id} to={"/events/" + e.id}>
            <Summary event={e} />
            <b>{confirmed(data, e.id).length} going</b> · {e.game_count ?? 0}{" "}
            games
          </Link>
        ))}
      </section>
    );
  }
  return (
    <>
      <div className="row">
        <h1>{calendar ? "Events" : "Home"}</h1>
        <Link className="action" to={"/events/new?day=" + selected}>
          Create event
        </Link>
      </div>
      {calendar ? (
        <>
          <Calendar
            date={selected}
            setDate={(day) => setParams({ day }, { replace: true })}
            events={data.events}
          />
          {list(
            selected,
            data.events
              .filter((e) => local(e.starts_at).startsWith(selected))
              .sort(
                (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
              ),
            "No bookings this day.",
          )}
        </>
      ) : (
        <Link className="text-link" to="/events">
          View events
        </Link>
      )}
      {calendar && !data.events.length ? (
        <p>No events yet</p>
      ) : (
        <>
          {list("Upcoming runs", next, "No upcoming runs")}
          {list("Previous runs", previous, "No previous events.")}
        </>
      )}
    </>
  );
}
function TimeInput({
  label,
  iso,
  day,
}: {
  label: string;
  iso?: string | null;
  day?: string;
}) {
  const [date, setDate] = useState(iso ? local(iso).slice(0, 10) : (day ?? ""));
  const [time, setTime] = useState(iso ? local(iso).slice(11) : "");
  const value = date + "T" + time;
  const [occurrence, choose] = useState(
    iso && Date.parse(iso) === Date.parse(instant(local(iso), "later"))
      ? "later"
      : iso
        ? "earlier"
        : "",
  );
  return (
    <div>
      <div className="time">
        <label>
          {label} date
          <input
            type="date"
            name={label + "Day"}
            required={!!day || !!time}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              choose("");
            }}
          />
        </label>
        <label>
          {label} time
          <input
            type="time"
            name={label + "Time"}
            required={!!date}
            value={time}
            onChange={(e) => {
              setTime(e.target.value);
              choose("");
            }}
          />
        </label>
      </div>
      {date && time && repeated(value) && (
        <label>
          Repeated {label} time
          <select
            name={label + "Occurrence"}
            required
            value={occurrence}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Choose occurrence</option>
            <option value="earlier">First</option>
            <option value="later">Second</option>
          </select>
        </label>
      )}
    </div>
  );
}
function Editor({ event, save }: Pick<Screen, "save"> & { event?: Booking }) {
  const [base, setBase] = useState(event);
  const [error, setError] = useState("");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const back = event ? "/events/" + event.id : "/events";
  return (
    <>
      <h1>{base ? "Edit event" : "Create event"}</h1>
      <section>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const get = (name: string) => String(form.get(name) ?? "").trim();
            const time = (label: string) =>
              instant(
                get(label + "Day") + "T" + get(label + "Time"),
                get(label + "Occurrence"),
              );
            try {
              const starts_at = time("Start"),
                ends_at = get("EndDay") ? time("End") : null;
              if (ends_at && Date.parse(ends_at) <= Date.parse(starts_at))
                throw Error("End must be after start.");
              const title = get("title");
              if (!title) throw Error("Enter a title.");
              const status = get("status") as Booking["status"];
              if (
                status === "cancelled" &&
                base?.status !== status &&
                !confirm("Cancel this event and keep its history?")
              )
                return;
              setError("");
              const id = await save({
                op: "event",
                id: base?.id,
                version: base?.version ?? 0,
                title,
                starts_at,
                ends_at,
                status,
                location: get("location") || null,
                notes: get("notes") || null,
                target_team_size: Number(get("size")),
              });
              if (id) navigate("/events/" + id, { replace: true });
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Check dates and times.",
              );
            }
          }}
        >
          <label>
            Title
            <input
              name="title"
              required
              defaultValue={base?.title ?? "Basketball Runs"}
            />
          </label>
          <p>Toronto time · End optional</p>
          <TimeInput
            label="Start"
            iso={base?.starts_at}
            day={params.get("day") || today()}
          />
          <TimeInput label="End" iso={base?.ends_at} />
          <label>
            Location
            <input name="location" defaultValue={base?.location ?? ""} />
          </label>
          <label>
            Target team size
            <input
              type="number"
              name="size"
              min="1"
              required
              defaultValue={base?.target_team_size ?? 4}
            />
          </label>
          <label>
            Status
            <select name="status" defaultValue={base?.status ?? "scheduled"}>
              {Object.entries(statuses).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Notes
            <textarea name="notes" defaultValue={base?.notes ?? ""} />
          </label>
          {error && <p role="alert">{error}</p>}
          {event && event.version !== base?.version ? (
            <div role="alert">
              Updated by another member.
              <Summary event={event} />
              <p>
                {event.notes} · Target {event.target_team_size}
              </p>
              <button type="button" onClick={() => setBase(event)}>
                Reapply my draft to this version
              </button>
            </div>
          ) : (
            <button className="action">Save event</button>
          )}
          <Link className="text-link" to={back}>
            Discard changes
          </Link>
        </form>
      </section>
    </>
  );
}
export function EventRoute(
  props: Screen & { edit?: boolean; refresh: () => Promise<unknown> },
) {
  const { id } = useParams();
  const event = props.data.events.find((e) => e.id === id);
  const [share, setShare] = useState("");
  if (id && !event)
    return (
      <>
        <p>Event unavailable.</p>
        <Link to="/events">Back to events</Link>
      </>
    );
  if (!event || props.edit)
    return <Editor key={id ?? "new"} event={event} save={props.save} />;
  return (
    <div key={id}>
      <Link
        className="text-link"
        to={"/events?day=" + local(event.starts_at).slice(0, 10)}
      >
        ‹ Events
      </Link>
      <h1>{event.title}</h1>
      <section>
        <p>{format.format(new Date(event.starts_at))}</p>
        {event.ends_at && <p>Until {format.format(new Date(event.ends_at))}</p>}
        <p>
          {statuses[event.status]} · Target {event.target_team_size}
        </p>
        <p>{event.location}</p>
        <p className="whitespace-pre-wrap">{event.notes}</p>
        <div className="row">
          <Link className="text-link" to="edit">
            Edit event
          </Link>
          <button
            onClick={async () => {
              const url = location.href;
              try {
                if (navigator.share)
                  await navigator.share({ title: event.title, url });
                else {
                  await navigator.clipboard.writeText(url);
                  setShare("Link copied.");
                }
              } catch (e) {
                if ((e as Error).name !== "AbortError") setShare(url);
              }
            }}
          >
            Share link
          </button>
        </div>
        {share && <p role="status">{share}</p>}
      </section>
      <div id="attendance">
        <AttendancePanel {...props} event={event.id} />
      </div>
      <EventPlay key={event.id} {...props} event={event} />
    </div>
  );
}
