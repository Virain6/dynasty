import { Sheet } from "./Precision";
import { Temporal } from "@js-temporal/polyfill";
import { useMemo, useState, useRef, useEffect } from "react";
import { Link, useSearchParams } from "react-router";
import {
  Plus,
  Info,
  Users,
  Pencil,
  Copy,
  Share,
  CircleX,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  X,
} from "lucide-react";
import {
  confirmed,
  month,
  local,
  schedule,
  statuses,
  today,
  zone,
  type Booking,
} from "./domain";
import type { Screen } from "./useRuns";
import { useTabValue } from "./Navigation";
import { Home } from "./Home";
import { useStats } from "./stats/useStats";

const day = (e: Booking) => local(e.starts_at).slice(0, 10);
const time = new Intl.DateTimeFormat("en-US", {
  timeZone: zone,
  hour: "numeric",
  minute: "2-digit",
});
export function Schedule({
  calendar,
  ...props
}: Screen & { calendar?: boolean }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);
  return calendar ? (
    <Timeline {...props} now={now} />
  ) : (
    <Home data={props.data} now={now} create={"/runs/new?day=" + today()} />
  );
}

function Timeline({ data, save, now }: Screen & { now: number }) {
  const [params, set] = useSearchParams();
  const selected = params.get("day") ?? "";
  let date = Temporal.PlainDate.from(today());
  try {
    if (/^\d{4}-\d\d-\d\d$/.test(selected))
      date = Temporal.PlainDate.from(selected);
  } catch {
    /* invalid day falls back to today */
  }
  const value = date.toString(),
    grid = month(value);
  const [expanded, expand] = useTabValue("runs.month", false);
  const [all, showAll] = useTabValue("runs.all", false);
  const [active, open] = useState<Booking>();
  const sheet = useRef<HTMLDialogElement>(null);
  const touch = useRef<number>(0);
  const timer = useRef<number | undefined>(undefined);
  const [notice, notify] = useState("");
  const { league, error, retry } = useStats(data, "All Time", "", "");
  useEffect(() => {
    if (active) sheet.current?.showModal();
  }, [active]);
  useEffect(() => {
    const scroll = () => {
      if (window.scrollY > 100) expand(false);
      clearTimeout(timer.current);
    };
    window.addEventListener("scroll", scroll);
    return () => {
      window.removeEventListener("scroll", scroll);
      clearTimeout(timer.current);
    };
  }, [expand]);
  const participation = useMemo(() => {
    const byRun = new Map<string, Set<string>>();
    for (const g of league?.games ?? []) {
      const ids = byRun.get(g.event_id) ?? new Set<string>();
      for (const id of [...g.a, ...g.b]) ids.add(id);
      byRun.set(g.event_id, ids);
    }
    return byRun;
  }, [league]);
  const days = expanded
    ? grid.days
    : Array.from({ length: 7 }, (_, i) =>
        date.add({ days: i + 1 - date.dayOfWeek }).toString(),
      );
  const booked = new Set(data.events.map(day));
  const choose = (day?: string) => set(day ? { day } : {}, { replace: true });
  const step = (n: number) =>
    choose(date.add(expanded ? { months: n } : { weeks: n }).toString());
  const { next, previous } = schedule(data.events, now);
  const matches = (e: Booking) => value === selected && day(e) === value;
  const upcoming = next.filter((e) => !matches(e));
  const history = previous.filter((e) => !matches(e));
  const months = new Map<string, Booking[]>();
  for (const e of history) {
    const key = day(e).slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key)!.push(e);
  }
  const create = "/runs/new?day=" + value;
  function actions(e: Booking) {
    notify("");
    open(e);
  }
  function row(e: Booking) {
    const start = Temporal.PlainDate.from(day(e));
    const past =
      e.status === "completed" ||
      (e.status === "scheduled" && Date.parse(e.starts_at) < now);
    const players = participation.get(e.id)?.size;
    return (
      <div key={e.id} className="booking">
        <Link
          to={"/runs/" + e.id}
          onPointerDown={(ev) => {
            if (ev.button === 0)
              timer.current = window.setTimeout(() => actions(e), 550);
          }}
          onPointerUp={() => clearTimeout(timer.current)}
          onPointerCancel={() => clearTimeout(timer.current)}
          onPointerLeave={() => clearTimeout(timer.current)}
          onContextMenu={(ev) => {
            ev.preventDefault();
            actions(e);
          }}
          onClick={(ev) => {
            if (active) ev.preventDefault();
          }}
        >
          <time dateTime={e.starts_at}>
            {start.toLocaleString("en-US", { weekday: "short" })}
            <b>{start.day}</b>
            {start.toLocaleString("en-US", { month: "short" })}
          </time>
          <div>
            <h3>{e.location || e.title}</h3>
            {e.location && <small>{e.title}</small>}
            <p>
              {past
                ? e.game_count +
                  " games" +
                  (players ? " · " + players + " players" : "")
                : time.format(new Date(e.starts_at)) +
                  (e.ends_at ? " – " + time.format(new Date(e.ends_at)) : "")}
            </p>
            <p>
              {past && e.status === "scheduled"
                ? "Incomplete"
                : e.status === "scheduled"
                  ? confirmed(data, e.id).length + " attending"
                  : statuses[e.status]}
            </p>
          </div>
        </Link>
        <button
          aria-label={"Actions for " + e.title}
          onClick={() => actions(e)}
        >
          <Ellipsis />
        </button>
      </div>
    );
  }
  return (
    <div className="timeline">
      <div className="row">
        <h1 className="app-page-title">Runs</h1>
        <Link className="text-link" to={create}>
          <Plus />
          <span className="sr-only">Create run</span>
        </Link>
      </div>
      <div
        className="strip"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1);
        }}
      >
        <div className="row">
          <button
            className="month"
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            {grid.title}
            <ChevronDown size={18} />
          </button>
          <button
            aria-label={"Previous " + (expanded ? "month" : "week")}
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
          <button onClick={() => choose()}>Today</button>
          <button
            aria-label={"Next " + (expanded ? "month" : "week")}
            onClick={() => step(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="calendar">
          {"MTWTFSS".split("").map((v, i) => (
            <span key={i}>{v}</span>
          ))}
          {days.map((d, i) => (
            <button
              key={d}
              aria-label={d + (booked.has(d) ? ", has runs" : "")}
              aria-pressed={d === value}
              style={
                expanded && !i
                  ? { gridColumnStart: ((grid.offset + 6) % 7) + 1 }
                  : undefined
              }
              onClick={() => choose(d)}
            >
              {Number(d.slice(-2))}
              <small>{booked.has(d) ? "•" : ""}</small>
            </button>
          ))}
        </div>
      </div>
      {selected === value && (
        <>
          <h2 className="eyebrow">
            {date.toLocaleString("en-US", { dateStyle: "full" })}
          </h2>
          {[...next, ...previous.slice().reverse()].filter(matches).map(row)}
          {data.events.length > 0 && !booked.has(value) && (
            <Link className="text-link" to={create}>
              Schedule a run for this day →
            </Link>
          )}
        </>
      )}
      {!data.events.length && (
        <>
          <h2>No runs yet</h2>
          <Link className="action" to={create}>
            Schedule a run
          </Link>
        </>
      )}
      {!!upcoming.length && (
        <>
          <h2 className="eyebrow">Upcoming</h2>
          {(all ? upcoming : upcoming.slice(0, 3)).map(row)}
          {upcoming.length > 3 && (
            <button className="action" onClick={() => showAll(!all)}>
              {all ? "Show fewer" : "View all →"}
            </button>
          )}
        </>
      )}
      {error && history.length > 0 && (
        <p role="alert">
          Participation unavailable. <button onClick={retry}>Retry</button>
        </p>
      )}
      {!!history.length && <h2 className="eyebrow">Past runs</h2>}
      {Array.from(months, ([key, events]) => (
        <div key={key}>
          <h3 className="sticky-month">{month(day(events[0])).title}</h3>
          {events.map(row)}
        </div>
      ))}
      <Sheet
        className="quick"
        ref={sheet}
        onClose={() => open(undefined)}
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
              · {time.format(new Date(active.starts_at))}{" "}
              {active.location && " · " + active.location}
            </p>
            <Link to={"/runs/" + active.id}>
              <Info size={20} aria-hidden />
              View details
            </Link>
            <Link to={"/runs/" + active.id + "?attendance"}>
              <Users size={20} aria-hidden />
              Manage attendance
            </Link>
            <Link to={"/runs/" + active.id + "/edit"}>
              <Pencil size={20} aria-hidden />
              Edit booking
            </Link>
            <Link to={"/runs/new?copy=" + active.id}>
              <Copy size={20} aria-hidden />
              Duplicate run
            </Link>
            <button
              onClick={async () => {
                const url = location.href.split("#")[0] + "#/runs/" + active.id;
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
              <Share size={20} aria-hidden />
              Share run
            </button>
            {notice && <p role="status">{notice}</p>}
            {active.status === "scheduled" && (
              <button
                className="danger"
                onClick={async () => {
                  if (!confirm("Cancel this run?")) return;
                  const {
                    id,
                    title,
                    version,
                    starts_at,
                    ends_at,
                    location,
                    notes,
                    target_team_size,
                  } = active;
                  sheet.current?.close();
                  await save({
                    op: "event",
                    id,
                    title,
                    version,
                    starts_at,
                    ends_at,
                    location,
                    notes,
                    target_team_size,
                    status: "cancelled",
                  });
                }}
              >
                <CircleX size={20} aria-hidden />
                Cancel run
              </button>
            )}
          </>
        )}
      </Sheet>
    </div>
  );
}
