import { courtKey, recall } from "./courtStorage";
import { Warning } from "./Precision";
import { useContext } from "react";
import { AccountIdentity, readDefaults, storeDefaults } from "./preferences";
import { CourtChoices } from "./Basketball";
import { useState, useRef } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { repeated, statuses, today, zone, type Booking } from "./domain";
import type { Screen } from "./useRuns";
import { Temporal } from "@js-temporal/polyfill";
import { ChevronDown, X } from "lucide-react";
import {
  stamp,
  asISO,
  millis,
  shifted,
  conflict,
  suggestion,
  type Stamp,
} from "./booking";
import { RunDetails } from "./RunDetails";
import "./booking.css";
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
function TimeInput({
  label,
  value,
  change,
}: {
  label: string;
  value: Stamp;
  change: (s: Stamp) => void;
}) {
  const { date, time, occurrence } = value;
  return (
    <div className="clock-fields">
      <label>
        {label} date
        <input
          type="date"
          name={label + "Day"}
          required={label === "Start" || !!time}
          value={date}
          onChange={(e) =>
            change({ ...value, date: e.target.value, occurrence: "" })
          }
        />
      </label>
      <label>
        {label} time
        <input
          type="time"
          name={label + "Time"}
          required={!!date}
          value={time}
          onChange={(e) =>
            change({ ...value, time: e.target.value, occurrence: "" })
          }
        />
      </label>
      {date && time && repeated(date + "T" + time) && (
        <label>
          Repeated {label} time
          <select
            required
            value={occurrence}
            onChange={(e) => change({ ...value, occurrence: e.target.value })}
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
function Editor({
  event,
  save,
  copy,
  data,
}: Screen & { event?: Booking; copy?: Booking }) {
  const { id: account } = useContext(AccountIdentity);
  const [defaults, changeDefaults] = useState(() => readDefaults(account));
  const [base, setBase] = useState(event);
  const [error, setError] = useState("");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const back = event ? "/runs/" + event.id : "/runs";
  const [initial] = useState(() => {
    let date = today();
    try {
      const raw = params.get("day");
      if (raw && /^\d{4}-\d\d-\d\d$/.test(raw))
        date = Temporal.PlainDate.from(raw).toString();
    } catch {
      /* use today */
    }
    const hint =
      !event && !copy ? suggestion(data.events, date, Date.now()) : undefined;
    const source =
      event ?? copy ?? (params.has("suggested") ? hint : undefined);
    const start = event
      ? stamp(event.starts_at)
      : { ...stamp(hint?.starts_at), date, occurrence: "" };
    const duration = source?.ends_at
      ? Date.parse(source.ends_at) - Date.parse(source.starts_at)
      : source
        ? 0
        : Number(defaults.duration) * 60000;
    return {
      start,
      end: event ? stamp(event.ends_at) : (shifted(start, duration) ?? stamp()),
      hint,
      duration,
    };
  });
  const [start, setStart] = useState(initial.start),
    [end, setEnd] = useState(initial.end);
  const duration = useRef(initial.duration);
  const [venue, setVenue] = useState(
    event?.location ?? copy?.location ?? initial.hint?.location ?? "",
  );
  const [editing, edit] = useState<"time" | "venue" | null>(null);
  const [more, expand] = useState(!!event);
  const warning = Number.isFinite(millis(start))
    ? conflict(
        data.events,
        event?.id,
        asISO(start),
        Number.isFinite(millis(end)) ? asISO(end) : "",
        venue,
      )
    : undefined;
  const pretty = (s: Stamp) =>
    s.time
      ? Temporal.PlainTime.from(s.time).toLocaleString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        })
      : "Choose time";
  const day = (s: Stamp) =>
    s.date
      ? Temporal.PlainDate.from(s.date).toLocaleString("en-US", {
          weekday: "long",
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Choose date";
  return (
    <div className="booking-editor">
      <div className="row">
        <h1 className="app-page-title">{base ? "Edit run" : "New run"}</h1>
        <Link className="text-link" aria-label="Close booking" to={back}>
          <X />
        </Link>
      </div>
      {initial.hint && !editing && (
        <p className="hint">
          Based on recent{" "}
          {Temporal.PlainDate.from(initial.start.date).toLocaleString("en-US", {
            weekday: "long",
          })}
          s
        </p>
      )}
      <form
        onInvalid={(e) => {
          const name = (e.target as HTMLInputElement).name;
          if (!name || /^(Start|End)/.test(name)) edit("time");
          else {
            edit(null);
            expand(true);
          }
          const input = e.target as HTMLInputElement;
          requestAnimationFrame(() => input.focus());
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const get = (name: string) => String(form.get(name) ?? "").trim();
          try {
            const starts_at = asISO(start),
              ends_at = end.date ? asISO(end) : null;
            if (ends_at && Date.parse(ends_at) <= Date.parse(starts_at))
              throw Error("End must be after start.");

            const title = get("title");
            if (!title) throw Error("Enter a title.");
            const status = get("status") as Booking["status"];
            if (
              base &&
              base.status !== status &&
              (status === "completed" || status === "cancelled")
            ) {
              const draft = recall(courtKey(data.group_id, base.id));
              if (draft && draft.phase !== "setup")
                throw Error(
                  "Unsaved game on this device. Resume and save or reset it first.",
                );
            }
            if (
              status !== "cancelled" &&
              warning &&
              !confirm(warning + ". Save this booking anyway?")
            )
              return;
            if (
              status === "cancelled" &&
              base?.status !== status &&
              !confirm("Cancel this run and keep its history?")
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
            if (id) {
              const failed = !base && !storeDefaults(account, defaults, id);
              navigate("/runs/" + id, {
                replace: true,
                state: { preferencesFailed: failed },
              });
            }
          } catch (err) {
            setError(
              err instanceof Error ? err.message : "Check dates and times.",
            );
          }
        }}
      >
        <div className="sentence" hidden={editing !== null}>
          Basketball on
          <br />
          <button type="button" onClick={() => edit("time")}>
            {day(start)}
          </button>
          <br />
          from{" "}
          <button type="button" onClick={() => edit("time")}>
            {pretty(start)}
          </button>{" "}
          to{" "}
          <button type="button" onClick={() => edit("time")}>
            {end.time
              ? (end.date !== start.date ? day(end) + " " : "") + pretty(end)
              : "Add end"}
          </button>
          <br />
          at{" "}
          <button type="button" onClick={() => edit("venue")}>
            {venue || "Add location"}
          </button>
        </div>
        <div hidden={editing !== "time"} className="adjust">
          <h2>Edit time</h2>
          <p>
            {day(start)} {venue && " · " + venue}
          </p>
          <p>Toronto time · End optional</p>
          <TimeInput
            label="Start"
            value={start}
            change={(s) => {
              setStart(s);
              const next = shifted(s, duration.current);
              if (next) setEnd(next);
            }}
          />
          <TimeInput
            label="End"
            value={end}
            change={(s) => {
              if (!s.date && s.time && !end.date) s.date = start.date;
              setEnd(s);
              duration.current = millis(s) - millis(start);
            }}
          />
          {end.date && (
            <button
              type="button"
              onClick={() => {
                setEnd(stamp());
                duration.current = 0;
              }}
            >
              Clear end
            </button>
          )}
          {millis(end) > millis(start) && (
            <p>Duration · {(millis(end) - millis(start)) / 60000} min</p>
          )}
          <button type="button" className="action" onClick={() => edit(null)}>
            Done
          </button>
        </div>
        <div hidden={editing !== "venue"} className="adjust">
          <h2>Edit location</h2>
          <label>
            Location
            <input
              type="text"
              name="location"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
            />
          </label>
          {Array.from(
            new Set(data.events.map((e) => e.location).filter(Boolean)),
          ).map((v) => (
            <button
              type="button"
              key={v}
              onClick={() => {
                setVenue(v!);
                edit(null);
              }}
            >
              {v}
            </button>
          ))}
          <button type="button" className="action" onClick={() => edit(null)}>
            Done
          </button>
        </div>
        {warning && (
          <Warning>{warning} · Check the schedule before saving.</Warning>
        )}
        <button
          className="options"
          hidden={editing !== null}
          type="button"
          aria-expanded={more}
          onClick={() => expand(!more)}
        >
          More options <ChevronDown size={18} />
        </button>
        <div hidden={!more || editing !== null} className="extras">
          <label>
            Title
            <input
              name="title"
              required
              defaultValue={base?.title ?? copy?.title ?? "Basketball Runs"}
            />
          </label>
          <label>
            Target team size
            <input
              type="number"
              name="size"
              min="1"
              required
              defaultValue={
                base?.target_team_size ??
                copy?.target_team_size ??
                Number(defaults.size)
              }
            />
          </label>
          {!base && (
            <>
              <h3>On this device</h3>
              <CourtChoices booking value={defaults} change={changeDefaults} />
            </>
          )}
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
            <textarea
              name="notes"
              defaultValue={base?.notes ?? copy?.notes ?? ""}
            />
          </label>
        </div>{" "}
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
          <button className="action">{base ? "Save run" : "Create run"}</button>
        )}
        <Link className="text-link" to={back}>
          Discard changes
        </Link>
      </form>
    </div>
  );
}
export function EventRoute(
  props: Screen & { edit?: boolean; refresh: () => Promise<unknown> },
) {
  const { id } = useParams();
  const event = props.data.events.find((e) => e.id === id);
  const [query] = useSearchParams();
  const copy = props.data.events.find((e) => e.id === query.get("copy"));

  if (id && !event)
    return (
      <>
        <p>Run unavailable.</p>
        <Link to="/runs">Back to runs</Link>
      </>
    );
  if (!event || props.edit)
    return (
      <Editor
        data={props.data}
        copy={event ? undefined : copy}
        key={id ?? "new"}
        event={event}
        save={props.save}
      />
    );
  return <RunDetails key={event.id} {...props} event={event} />;
}
