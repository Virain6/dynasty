import { useContext, useState, useEffect, useRef } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Temporal } from "@js-temporal/polyfill";
import {
  CalendarDays,
  Clock,
  MapPin,
  UsersRound,
  ChevronDown,
} from "lucide-react";
import { type Booking, today } from "./domain";
import {
  stamp,
  asISO,
  millis,
  suggestion,
  duplicateDate,
  collisions,
} from "./booking";
import {
  dayLabel,
  pretty,
  durationLabel,
  DatePicker,
  TimePicker,
  LocationPicker,
  move,
  Panel,
} from "./BookingSheets";
import { AccountIdentity, readDefaults, storeDefaults } from "./preferences";
import { CourtChoices } from "./Basketball";
import { Warning } from "./Precision";
import { Wordmark } from "./Brand";
import { RunDetails } from "./RunDetails";
import type { Screen } from "./useRuns";
import "./booking.css";
function Editor({
  event,
  copy,
  save,
  data,
}: Screen & { event?: Booking; copy?: Booking }) {
  const [params] = useSearchParams(),
    navigate = useNavigate(),
    { id: account } = useContext(AccountIdentity);
  const [base, rebase] = useState(event);
  const [initial] = useState(() => {
    let date = copy ? duplicateDate(copy, today(), Date.now()) : today();
    try {
      const raw = params.get("day");
      if (raw && /^\d{4}-\d\d-\d\d$/.test(raw))
        date = Temporal.PlainDate.from(raw).toString();
    } catch {
      /* invalid day link */
    }
    const hint =
      !event && !copy && !params.has("blank")
        ? suggestion(data.events, date, Date.now())
        : undefined;
    const source = event ?? copy ?? hint,
      defaults = readDefaults(account, (event ?? copy)?.id);
    const start = event
      ? stamp(event.starts_at)
      : { ...stamp(source?.starts_at), date, occurrence: "" };
    const minutes = source
      ? source.ends_at
        ? (Date.parse(source.ends_at) - Date.parse(source.starts_at)) / 60000
        : 0
      : Number(defaults.duration);
    return {
      hint,
      defaults,
      time: move(start, minutes),
      venue: source?.location ?? "",
      size: source?.target_team_size ?? Number(defaults.size),
      title: (event ?? copy)?.title ?? "",
      notes: (event ?? copy)?.notes ?? "",
    };
  });
  const [draft, update] = useState(initial),
    [panel, set] = useState(""),
    [more, expand] = useState(false),
    [error, report] = useState("");
  const { time, venue, size, defaults, title, notes } = draft,
    { start, end, minutes } = time;
  const patch = (part: Partial<typeof draft>) => update({ ...draft, ...part });
  const dirty = JSON.stringify(initial) !== JSON.stringify(draft),
    locked = useRef(false);
  const active = base?.status === "in_progress",
    valid =
      Number.isFinite(millis(start)) &&
      (!minutes || millis(end) > millis(start)) &&
      Number.isInteger(size) &&
      size > 0;
  const issue = valid
    ? collisions(
        data.events,
        event?.id,
        asISO(start),
        minutes ? asISO(end) : "",
        venue,
      )
    : [];
  const back = event ? "/runs/" + event.id : "/runs?day=" + start.date;
  const stale = event && base?.version !== event.version;
  const close = () => set("");
  const selected = params.has("day") && !params.has("suggested");
  const weekday = Temporal.PlainDate.from(start.date).toLocaleString("en-US", {
    weekday: "long",
  });
  const headline = base
    ? "Edit run"
    : copy
      ? "Run it back."
      : selected
        ? weekday
        : initial.hint
          ? "Run it back."
          : "Let’s play.";
  useEffect(() => {
    if (!dirty) return;
    function protect(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);
  async function submit(override = false) {
    if (!valid || locked.current || stale) return;
    if (issue.length && !override) {
      set("conflict");
      return;
    }
    locked.current = true;
    report("");
    close();
    try {
      const id = await save({
        op: "event",
        id: base?.id,
        version: base?.version ?? 0,
        status: base?.status ?? "scheduled",
        title: title.trim() || "Basketball Runs",
        notes: notes.trim() || null,
        location: venue.trim() || null,
        starts_at: asISO(start),
        ends_at: minutes ? asISO(end) : null,
        target_team_size: size,
      });
      if (id) {
        const failed =
          (!base ||
            JSON.stringify(defaults) !== JSON.stringify(initial.defaults)) &&
          !storeDefaults(account, defaults, id, !!base);
        navigate("/runs/" + id, {
          replace: true,
          state: { preferencesFailed: failed },
        });
      } else report("Check the save status above. Your draft is still here.");
    } finally {
      locked.current = false;
    }
  }
  const fields = [
    {
      name: "Date",
      icon: CalendarDays,
      value: dayLabel(start.date, false),
      sub: start.date.slice(0, 4),
      modified: start.date !== initial.time.start.date,
    },
    {
      name: "Time",
      icon: Clock,
      value: pretty(start) + (end.time ? " – " + pretty(end) : ""),
      sub:
        durationLabel(minutes) + (end.date > start.date ? " · Next day" : ""),
      modified:
        start.time !== initial.time.start.time ||
        minutes !== initial.time.minutes,
    },
    {
      name: "Location",
      icon: MapPin,
      value: venue || "Add location",
      sub: "",
      modified: venue !== initial.venue,
    },
    {
      name: "Format",
      icon: UsersRound,
      value: size ? size + "v" + size : "Choose size",
      sub: "",
      modified: size !== initial.size || defaults !== initial.defaults,
    },
  ];
  return (
    <div className="booking-editor">
      <div className="row">
        <Wordmark />
        <button
          aria-label="Close booking"
          onClick={() => (dirty ? set("discard") : navigate(back))}
        >
          Cancel
        </button>
      </div>
      <p className="eyebrow">{base ? "Manage booking" : "New run"}</p>
      <h1>{headline}</h1>
      {copy ? (
        <p>Copied from {dayLabel(stamp(copy.starts_at).date)}</p>
      ) : initial.hint ? (
        <p>
          Based on recent{" "}
          {Temporal.PlainDate.from(initial.time.start.date).toLocaleString(
            "en-US",
            { weekday: "long" },
          )}
          s
        </p>
      ) : (
        !base && <p>Choose a time and add a location if known.</p>
      )}
      {fields.map(({ name, icon: Icon, value, sub, modified }, i) => (
        <button
          key={name}
          className="booking-value"
          disabled={active && i !== 2}
          onClick={() => set(name)}
        >
          <Icon size={20} />
          <span>
            <strong>{value}</strong> <ChevronDown size={14} />
            {sub && <small>{sub}</small>}
            {base && modified && <small>Changed</small>}
          </span>
        </button>
      ))}
      {base && size !== initial.size && (
        <Warning>
          Review team sizes after saving. Existing assignments stay unchanged.
        </Warning>
      )}
      <button
        className="pick"
        aria-expanded={more}
        onClick={() => expand(!more)}
      >
        More options
        <ChevronDown />
      </button>
      {more ? (
        <div className="extras">
          <label>
            Title
            <input
              value={title}
              placeholder="Basketball Runs"
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <label>
            Notes
            <textarea
              value={notes}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </label>
          {base && (notes !== initial.notes || title !== initial.title) && (
            <small>Booking details changed</small>
          )}
        </div>
      ) : (
        <p>Title and notes</p>
      )}
      {stale && (
        <Warning>
          Updated by another member. {event.title} · {event.location} ·{" "}
          {event.notes} · {dayLabel(stamp(event.starts_at).date)}{" "}
          {pretty(stamp(event.starts_at))} · {event.target_team_size} per team.{" "}
          {base?.status === event.status && (
            <button onClick={() => rebase(event)}>
              Reapply my draft to this version
            </button>
          )}
        </Warning>
      )}
      {error && <Warning>{error}</Warning>}
      <div className="p4-foot">
        <button
          className="action"
          disabled={!valid || !!stale || (!!base && !dirty)}
          onClick={() => submit()}
        >
          {base ? "Save changes" : "Create run"}
        </button>
        {initial.hint && !selected && (
          <Link className="text-link" to="/runs/new?blank">
            Create a different run
          </Link>
        )}
      </div>
      {panel && (
        <Panel
          key={panel}
          title={
            panel === "Location"
              ? "Choose location"
              : panel === "conflict"
                ? (issue[0]?.title ?? "Review booking")
                : panel === "discard"
                  ? "Discard changes?"
                  : panel
          }
          close={close}
        >
          {panel === "Date" && (
            <DatePicker
              events={data.events}
              value={start.date}
              pick={(date) => {
                patch({
                  time: move({ ...start, date, occurrence: "" }, minutes),
                });
                close();
              }}
            />
          )}
          {panel === "Time" && (
            <TimePicker
              value={time}
              pick={(time) => {
                patch({ time });
                close();
              }}
            />
          )}
          {panel === "Location" && (
            <LocationPicker
              value={venue}
              events={data.events}
              pick={(venue) => {
                patch({ venue });
                close();
              }}
            />
          )}
          {panel === "Format" && (
            <>
              <label>
                Target team size
                <input
                  type="number"
                  min="1"
                  value={size || ""}
                  onChange={(e) => patch({ size: Number(e.target.value) })}
                />
              </label>
              <CourtChoices
                booking
                value={defaults}
                change={(defaults) => patch({ defaults })}
              />
              <button
                className="action"
                disabled={!size || !Number.isInteger(size)}
                onClick={close}
              >
                Done
              </button>
            </>
          )}
          {panel === "discard" && (
            <>
              <p>Your unsaved changes will be lost.</p>
              <button className="danger pick" onClick={() => navigate(back)}>
                Discard changes
              </button>
              <button className="action" onClick={close}>
                Keep editing
              </button>
            </>
          )}
          {panel === "conflict" && (
            <>
              <Warning>Check the existing booking before saving.</Warning>
              {issue.map(({ event: e, minutes }) => (
                <div key={e.id}>
                  <h3>{e.title}</h3>
                  <p>
                    {e.location} · {dayLabel(stamp(e.starts_at).date)} ·{" "}
                    {pretty(stamp(e.starts_at))}
                    {minutes > 0 ? " · " + minutes + " min overlap" : ""}
                  </p>
                  <Link
                    target="_blank"
                    rel="noopener"
                    className="text-link"
                    to={"/runs/" + e.id}
                  >
                    View existing run ↗
                  </Link>
                </div>
              ))}
              <button className="action" onClick={() => submit(true)}>
                {base ? "Save" : "Create"} anyway
              </button>
              <button onClick={close}>Keep editing</button>
            </>
          )}
        </Panel>
      )}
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
  if (event && props.edit && ["cancelled", "completed"].includes(event.status))
    return <Link to={"/runs/" + event.id}>Review run history</Link>;
  if (!event || props.edit)
    return (
      <Editor
        data={props.data}
        copy={event ? undefined : copy}
        key={
          id ??
          JSON.stringify([
            query.get("day"),
            query.get("copy"),
            query.has("suggested"),
            query.has("blank"),
          ])
        }
        event={event}
        save={props.save}
      />
    );
  return <RunDetails key={event.id} {...props} event={event} />;
}
