import { Sheet, SectionTabs } from "./Precision";
import { Temporal } from "@js-temporal/polyfill";
import { useState, useRef, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { Plus, ChevronLeft, ChevronRight, Ellipsis, X } from "lucide-react";
import {
  confirmed,
  month,
  local,
  schedule,
  today,
  zone,
  type Booking,
} from "./domain";
import type { Screen } from "./useRuns";
import { useTabValue } from "./Navigation";
import { Home } from "./Home";
import { useStats } from "./stats/useStats";
import { resumeRuns, courtKey, recall } from "./courtStorage";
import { transition } from "./runActions";
const day = (e: Booking) => local(e.starts_at).slice(0, 10);
const time = (e: Booking) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(e.starts_at));
export function Schedule({
  calendar,
  ...props
}: Screen & { calendar?: boolean }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    let timer: number;
    function update() {
      clearTimeout(timer);
      const t = Date.now();
      tick(t);
      const boundaries = props.data.events
        .flatMap((e) => [
          Date.parse(e.starts_at) - 1800000,
          Date.parse(e.starts_at),
          Date.parse(e.ends_at ?? e.starts_at) + 48 * 3600000 + 1,
        ])
        .filter((n) => n > t);
      timer = window.setTimeout(
        update,
        Math.min(60000 - (t % 60000), ...boundaries.map((n) => n - t)),
      );
    }
    update();
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
    };
  }, [props.data]);
  return calendar ? (
    <Timeline {...props} now={now} />
  ) : (
    <Home {...props} now={now} create={"/runs/new?day=" + today()} />
  );
}
export function calendarDays(date: Temporal.PlainDate, expanded: boolean) {
  const first = expanded ? date.with({ day: 1 }) : date;
  const start = first.subtract({ days: first.dayOfWeek - 1 });
  const count = expanded
    ? Math.max(35, Math.ceil((first.dayOfWeek - 1 + first.daysInMonth) / 7) * 7)
    : 7;
  return Array.from({ length: count }, (_, i) => start.add({ days: i }));
}
function Calendar({
  date,
  events,
  choose,
  create,
}: {
  date: Temporal.PlainDate;
  events: Booking[];
  choose: (v?: string) => void;
  create: string;
}) {
  const [expanded, expand] = useTabValue("runs.month", false);
  const touch = useRef([0, 0]),
    value = date.toString();
  const step = (i: number) =>
    choose(date.add(expanded ? { months: i } : { weeks: i }).toString());
  const marked = new Map<string, Booking[]>();
  for (const e of events)
    if (e.status !== "cancelled") {
      const d = day(e);
      if (!marked.has(d)) marked.set(d, []);
      marked.get(d)!.push(e);
    }
  const name = date.toLocaleString("en-US", { month: "long" });
  return (
    <div
      className="strip"
      onTouchStart={(e) => {
        const p = e.touches[0];
        touch.current = [p.clientX, p.clientY];
      }}
      onTouchEnd={(e) => {
        const p = e.changedTouches[0],
          dx = p.clientX - touch.current[0];
        if (Math.abs(dx) > Math.max(60, Math.abs(p.clientY - touch.current[1])))
          step(dx < 0 ? 1 : -1);
      }}
    >
      <div className="forest">
        <h1 className="eyebrow">Runs</h1>
        <div className="row">
          <button
            className={"month" + (name.length > 7 ? " long" : "")}
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            {name} <span>{date.year}</span>
          </button>
          <button onClick={() => choose()}>Today</button>
          <Link className="plus" aria-label="Create run" to={create}>
            <Plus />
          </Link>
        </div>
      </div>
      <div className="calendar">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((n) => (
          <span key={n}>{n}</span>
        ))}
        {calendarDays(date, expanded).map((d) => {
          const iso = d.toString(),
            entries = marked.get(iso) ?? [],
            current = iso === today();
          return (
            <button
              key={iso}
              aria-current={current ? "date" : undefined}
              aria-label={
                d.toLocaleString("en-US", { dateStyle: "full" }) +
                ", " +
                entries.length +
                (entries.length === 1 ? " run" : " runs") +
                (current ? ", today" : "")
              }
              aria-description={
                entries.map((e) => e.status.replace("_", " ")).join(", ") ||
                undefined
              }
              aria-pressed={iso === value}
              className={d.month !== date.month ? "adjacent" : ""}
              onClick={() => choose(iso)}
            >
              {d.day}
              <span aria-hidden>
                {entries.slice(0, 3).map((e) => (
                  <i key={e.id} className={e.status}>
                    ●
                  </i>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="row">
        <button
          aria-label={"Previous " + (expanded ? "month" : "week")}
          onClick={() => step(-1)}
        >
          <ChevronLeft size={20} />
        </button>
        <button aria-expanded={expanded} onClick={() => expand(!expanded)}>
          {expanded ? "Show week ⌃" : "Show month ⌄"}
        </button>
        <button
          aria-label={"Next " + (expanded ? "month" : "week")}
          onClick={() => step(1)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
}
function Timeline({ data, save, now }: Screen & { now: number }) {
  const [params, set] = useSearchParams();
  let date = Temporal.PlainDate.from(today());
  try {
    const raw = params.get("day");
    if (raw && /^\d{4}-\d\d-\d\d$/.test(raw))
      date = Temporal.PlainDate.from(raw);
  } catch {
    /* invalid day uses today */
  }
  const value = date.toString(),
    create = "/runs/new?day=" + value;
  const list = params.get("list"),
    full = list === "upcoming" || list === "history";
  const [expanded, expand] = useTabValue("runs.expanded", "");
  const [selected, open] = useState("");
  const active = data.events.find(
    (e) => e.id === selected && e.status !== "cancelled",
  );
  const sheet = useRef<HTMLDialogElement>(null),
    timer = useRef<number | undefined>(undefined),
    origin = useRef([0, 0]);
  const [notice, notify] = useState("");
  const { league, error, retry } = useStats(data, "All Time", "", "");
  const players = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const g of league?.games ?? []) {
      const ids = map.get(g.event_id) ?? new Set<string>();
      for (const p of [...g.a, ...g.b]) ids.add(p);
      map.set(g.event_id, ids);
    }
    return map;
  }, [league]);
  useEffect(() => {
    if (active) sheet.current?.showModal();
    else sheet.current?.close();
  }, [active]);
  useEffect(() => {
    const stop = () => clearTimeout(timer.current);
    window.addEventListener("scroll", stop);
    return () => {
      stop();
      window.removeEventListener("scroll", stop);
    };
  }, []);
  const { next, previous } = schedule(data.events, now);
  // Keep overdue bookings on today's list while a member can still start them.
  const overdue = previous.filter(
    (e) => e.status === "scheduled" && day(e) === today(),
  );
  next.push(...overdue.reverse());
  const matches = (e: Booking) => value === day(e);
  const chosen = data.events
    .filter(matches)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const upcoming = next.filter((e) => full || !matches(e));
  const history = previous.filter(
    (e) => !overdue.includes(e) && (full || !matches(e)),
  );
  const months = new Map<string, Booking[]>();
  for (const e of history) {
    const key = day(e).slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key)!.push(e);
  }
  const route = (view: string) =>
    "?day=" + value + (view ? "&list=" + view : "");
  function actions(e: Booking) {
    notify("");
    open(e.id);
  }
  function rows(events: Booking[], single = false) {
    return events.map((e, i) => {
      const d = Temporal.PlainDate.from(day(e)),
        [clock, ampm] = time(e).split(" ");
      const done = e.status === "completed",
        cancel = e.status === "cancelled",
        live = e.status === "in_progress";
      const going = confirmed(data, e.id).length,
        maybe = data.attendance.filter(
          (a) => a.event_id === e.id && a.status === "maybe",
        ).length;
      const extra =
        maybe + " maybe · " + e.target_team_size + "v" + e.target_team_size;
      const meta = [
        !single && time(e),
        e.location,
        cancel
          ? "Cancelled"
          : done
            ? e.game_count +
              " games" +
              (players.has(e.id)
                ? " · " + players.get(e.id)!.size + " players"
                : "")
            : live
              ? "In progress · " + e.game_count + " recorded games"
              : going +
                " going" +
                (day(e) === today()
                  ? " · " + extra
                  : Date.parse(e.starts_at) < now
                    ? " · Incomplete"
                    : ""),
      ]
        .filter(Boolean)
        .join(" · ");
      const path = "/runs/" + e.id;
      return (
        <div
          className={
            "booking " +
            e.status +
            (events[i + 1] && day(events[i + 1]) === day(e) ? " rail" : "")
          }
          key={e.id}
        >
          <time dateTime={e.starts_at}>
            {single ? (
              <>
                {clock}
                <small>{ampm}</small>
              </>
            ) : (
              <>
                <small>{d.toLocaleString("en-US", { weekday: "short" })}</small>
                {d.day}
                <small>{d.toLocaleString("en-US", { month: "short" })}</small>
              </>
            )}
          </time>
          <button
            className="desc"
            aria-expanded={expanded === e.id}
            onPointerDown={(ev) => {
              if (!cancel && ev.button === 0) {
                origin.current = [ev.clientX, ev.clientY];
                timer.current = window.setTimeout(() => actions(e), 550);
              }
            }}
            onPointerMove={(ev) => {
              if (
                Math.hypot(
                  ev.clientX - origin.current[0],
                  ev.clientY - origin.current[1],
                ) > 10
              )
                clearTimeout(timer.current);
            }}
            onPointerLeave={() => clearTimeout(timer.current)}
            onPointerUp={() => clearTimeout(timer.current)}
            onPointerCancel={() => clearTimeout(timer.current)}
            onContextMenu={(ev) => {
              if (!cancel) {
                ev.preventDefault();
                clearTimeout(timer.current);
                actions(e);
              }
            }}
            onClick={() => {
              if (!active) expand(expanded === e.id ? "" : e.id);
            }}
          >
            {e.title}
            <small>{meta}</small>
          </button>
          {!cancel && (
            <button
              className="icon-button"
              aria-haspopup="dialog"
              aria-label={"Actions for " + e.title}
              onClick={() => actions(e)}
            >
              <Ellipsis size={20} />
            </button>
          )}
          {expanded === e.id && (
            <div className="extra">
              <small>
                {time(e)}
                {e.ends_at && " – " + time({ ...e, starts_at: e.ends_at })}
                {e.status === "scheduled" &&
                  day(e) !== today() &&
                  " · " + extra}
              </small>
              <Link className="text-link" to={path}>
                {done ? "View recap" : "View run"} ↗
              </Link>
            </div>
          )}
        </div>
      );
    });
  }
  const root = "/runs/" + active?.id,
    done = active?.status === "completed",
    live = active?.status === "in_progress";
  async function finish(e: Booking) {
    const draft = recall(courtKey(data.group_id, e.id));
    if (draft && !draft.between && draft.phase !== "setup") {
      notify("Unsaved game on this device. Resume and save or reset it first.");
      return;
    }
    if (
      !confirm(
        live
          ? "End this run? Check all devices for unsaved games. Recorded results will remain available."
          : "Cancel this run and keep its history?",
      )
    )
      return;
    sheet.current?.close();
    await save(transition(e, live ? "completed" : "cancelled"));
  }
  return (
    <div className="timeline">
      {full ? (
        <>
          <Link className="text-link" to={route("")} state={{ tab: true }}>
            ‹ Calendar
          </Link>
          <h1 className="app-page-title">
            {list === "history" ? "Run history" : "Upcoming runs"}
          </h1>
          <SectionTabs className="listing">
            <Link
              aria-current={list === "upcoming" ? "page" : undefined}
              to={route("upcoming")}
            >
              Upcoming
            </Link>
            <Link
              aria-current={list === "history" ? "page" : undefined}
              to={route("history")}
            >
              History
            </Link>
          </SectionTabs>
        </>
      ) : (
        <>
          <Calendar
            date={date}
            events={data.events}
            create={create}
            choose={(d) => set(d ? { day: d } : {}, { replace: true })}
          />
          <div className="row chosen">
            <h2>
              {date.toLocaleString("en-US", {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </h2>
            <small>
              {chosen.length} {chosen.length === 1 ? "run" : "runs"}
            </small>
          </div>
          {rows(chosen, true)}
          {!chosen.length && (
            <>
              <p>{data.events.length ? "No runs scheduled." : "No runs yet"}</p>
              <Link className="text-link" to={create}>
                Schedule a run for this day →
              </Link>
            </>
          )}
          <div className="row upcoming-title">
            <h2>Upcoming</h2>
            <Link className="text-link" to={route("upcoming")}>
              All runs ↗
            </Link>
          </div>
        </>
      )}
      {list !== "history" && rows(full ? upcoming : upcoming.slice(0, 3))}
      {list === "upcoming" && !upcoming.length && <p>No upcoming runs</p>}
      {!full && (
        <Link className="text-link" to={route("history")}>
          Run history ↗
        </Link>
      )}
      {error && (
        <p role="alert">
          Participation unavailable. <button onClick={retry}>Retry</button>
        </p>
      )}
      {list === "history" &&
        (!months.size ? (
          <p>No past runs</p>
        ) : (
          Array.from(months, ([key, events]) => (
            <div key={key}>
              <h3 className="sticky-month">{month(day(events[0])).title}</h3>
              {rows(events)}
            </div>
          ))
        ))}
      <Sheet
        className="quick"
        ref={sheet}
        onClose={() => open("")}
        aria-label="Run actions"
      >
        {active && (
          <>
            <div className="row">
              <h2>{active.title}</h2>
              <button
                aria-label="Close actions"
                onClick={() => sheet.current?.close()}
              >
                <X />
              </button>
            </div>
            <p>
              {Temporal.PlainDate.from(day(active)).toLocaleString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}{" "}
              · {time(active)} · {active.location}
            </p>
            <Link
              to={
                live
                  ? (resumeRuns(data.group_id, [active])[0]?.to ?? root)
                  : root
              }
            >
              {live ? "Resume run" : done ? "View recap" : "View run"}
            </Link>
            {!live && !done && <Link to={root + "/edit"}>Edit booking</Link>}
            {!done && <Link to={root + "?attendance"}>Manage attendance</Link>}
            {live && <Link to={root + "?tab=Teams"}>Edit teams</Link>}
            {done ? (
              <>
                <Link to={root + "?tab=Games"}>View games</Link>
                {active.game_count > 0 && (
                  <Link state={{ previewRecap: true }} to={root}>
                    Share recap
                  </Link>
                )}
              </>
            ) : (
              <button
                onClick={async () => {
                  const url = location.href.split("#")[0] + "#" + root;
                  try {
                    if (navigator.share)
                      await navigator.share({ title: active.title, url });
                    else {
                      await navigator.clipboard.writeText(url);
                      notify("Link copied.");
                    }
                  } catch (err) {
                    if ((err as Error).name !== "AbortError") notify(url);
                  }
                }}
              >
                Share run
              </button>
            )}
            {!live && (
              <Link to={"/runs/new?copy=" + active.id}>Duplicate booking</Link>
            )}
            {notice && <p role="status">{notice}</p>}
            {!done && (
              <button className="danger" onClick={() => finish(active)}>
                {live ? "End run" : "Cancel run"}
              </button>
            )}
          </>
        )}
      </Sheet>
    </div>
  );
}
