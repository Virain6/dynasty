import { ArrowRight, ChevronRight, Plus, Clock3, MapPin } from "lucide-react";
import { Link } from "react-router";
import {
  confirmed,
  schedule,
  statuses,
  zone,
  type Booking,
  type Snapshot,
} from "./domain";
import "./home.css";

function date(options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone: zone, ...options });
}
const day = date({ day: "numeric" }),
  year = date({ year: "numeric" }),
  month = date({ month: "short" }),
  weekday = date({ weekday: "long" }),
  full = date({
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  }),
  time = date({ hour: "numeric", minute: "2-digit", timeZoneName: "short" });
function times(event: Booking) {
  const start = new Date(event.starts_at);
  const end = event.ends_at && new Date(event.ends_at);
  return (
    time.format(start) +
    (end
      ? " – " +
        (full.format(start) === full.format(end)
          ? ""
          : full.format(end) + " ") +
        time.format(end)
      : "")
  );
}

function RunList({
  title,
  events,
  data,
  empty,
}: {
  title: string;
  events: Booking[];
  data: Snapshot;
  empty: string;
}) {
  return (
    <section className="run-list">
      <h2>{title}</h2>
      {!events.length && <p>{empty}</p>}
      {events.map((event) => {
        const start = new Date(event.starts_at);
        const games = event.game_count ?? 0;
        return (
          <Link key={event.id} to={"/runs/" + event.id} className="run-row">
            <time dateTime={event.starts_at}>
              {month.format(start)}
              <b>{day.format(start)}</b>
              {year.format(start)}
            </time>
            <div>
              <h3>{event.title}</h3>
              <p>
                {weekday.format(start)} · {times(event)}
              </p>
              {event.location && <p>{event.location}</p>}
              <p>
                {statuses[event.status]} · {confirmed(data, event.id).length}{" "}
                going · {games} {games === 1 ? "game" : "games"}
              </p>
            </div>
            <ChevronRight aria-hidden />
          </Link>
        );
      })}
    </section>
  );
}

export function Home({ data, create }: { data: Snapshot; create: string }) {
  const { next, previous } = schedule(data.events);
  const event = next.find((e) => e.status !== "cancelled");
  const start = event && new Date(event.starts_at);
  const upcoming = next.filter((e) => e !== event);
  return (
    <div className="home">
      <h1 className="sr-only">Home</h1>
      <section className="feature">
        <div className="eyebrow">
          {event
            ? event.status === "in_progress"
              ? "In progress"
              : "Next run"
            : "Your schedule"}
        </div>
        {event && start ? (
          <>
            <h2>
              {weekday.format(start)}
              <br />
              {month.format(start)} {day.format(start)}{" "}
              <span>{year.format(start)}</span>
            </h2>
            <h3>{event.title}</h3>
            <p>
              <Clock3 aria-hidden />
              {times(event)}
            </p>
            {event.location && (
              <p>
                <MapPin aria-hidden />
                {event.location}
              </p>
            )}
            <div className="run-summary">
              {confirmed(data, event.id).length} going · {event.game_count ?? 0}{" "}
              {event.game_count === 1 ? "game" : "games"}
            </div>
          </>
        ) : (
          <h2>No upcoming runs</h2>
        )}
        {event?.status !== "in_progress" && (
          <Link
            className="action"
            aria-label={
              event
                ? ["View run", event.title, event.location]
                    .filter(Boolean)
                    .join(" · ")
                : undefined
            }
            to={event ? "/runs/" + event.id : create}
          >
            {event ? "View run" : "Create run"}
            <ArrowRight aria-hidden />
          </Link>
        )}
      </section>
      <div className="row home-actions">
        <Link className="text-link" to="/runs">
          All runs <ChevronRight aria-hidden />
        </Link>
        {event && (
          <Link className="text-link" to={create}>
            <Plus aria-hidden />
            Create run
          </Link>
        )}
      </div>
      {upcoming.length > 0 && (
        <RunList
          title="Upcoming runs"
          events={upcoming}
          data={data}
          empty="No upcoming runs"
        />
      )}
      <RunList
        title="Previous runs"
        events={previous}
        data={data}
        empty="No previous runs."
      />
    </div>
  );
}
