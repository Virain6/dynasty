import { SectionTabs } from "./Precision";
import { resumeRuns } from "./courtStorage";
import { ArrowRight, Plus } from "lucide-react";
import { Link } from "react-router";
import { confirmed, zone, type Snapshot } from "./domain";
import { context } from "./context";
import { useTabValue } from "./Navigation";
import { rank, provisionalGames } from "./stats/analytics";
import { useStats } from "./stats/useStats";
import photo from "./summit.jpg";
import "./home.css";

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: zone, ...options }).format;
const weekday = format({ weekday: "long" }),
  date = format({ month: "short", day: "numeric" }),
  time = format({ hour: "numeric", minute: "2-digit" });
export function Home({
  data,
  now,
  create,
}: {
  data: Snapshot;
  now: number;
  create: string;
}) {
  const active = resumeRuns(data.group_id, data.events);
  const { event, last, upcoming, live, dayOf, recap } = context(
    data.events,
    now,
    active[0]?.event,
  );
  const start = event && new Date(event.starts_at);
  const { league, error, retry } = useStats(data, "All Time", "", "");
  const [minimum] = useTabValue("stats.minimum", provisionalGames);
  const [choice, choose] = useTabValue("home.period", "");
  const periods = live ? ["Current run"] : ["Last run", "Last 10", "All time"];
  const period = live
    ? periods[0]
    : choice || (dayOf ? "Last 10" : recap ? "Last run" : "All time");
  const games = league?.games ?? [];
  const sample =
    period === "All time"
      ? games
      : period === "Last 10"
        ? games.slice(-10)
        : games.filter((g) => g.event_id === (live ?? last)?.id);
  const leaders = rank(league?.lines ?? [], "rate", true, minimum).filter(
    (r) => r.place && r.place <= 3,
  );
  const streak = league?.lines.reduce(
    (best, line) => (line.streak > best.streak ? line : best),
    { name: "", streak: 0 },
  );
  const latest = games.filter((g) => g.event_id === last?.id).at(-1);
  const title = live
    ? active.length > 1
      ? active.length +
        " active runs · " +
        (active[0].local ? "Last played" : "Earliest start")
      : "In progress"
    : dayOf
      ? "Game day"
      : recap
        ? "Run complete"
        : event
          ? "Next run"
          : "";
  return (
    <div className="home">
      <h1 className="sr-only">Home</h1>
      <img className="summit" alt="" src={photo} />
      <div className="feature">
        {event && start ? (
          <>
            <div className="eyebrow">{title}</div>
            <h2>
              {live
                ? event.title
                : dayOf
                  ? Number(
                      new Intl.DateTimeFormat("en-GB", {
                        hour: "2-digit",
                        timeZone: zone,
                      }).format(start),
                    ) >= 17
                    ? "Tonight"
                    : "Today"
                  : weekday(start)}
            </h2>
            <p>
              {date(start)}{" "}
              {!recap && (
                <>
                  {" "}
                  / <b>{time(start)}</b>
                </>
              )}
            </p>
            <p>
              {event.location || (!live && event.title)}{" "}
              {(event.location || !live) && " · "}
              {recap || live
                ? event.game_count + " games"
                : confirmed(data, event.id).length + " attending"}
            </p>
          </>
        ) : (
          <>
            <h2>No run scheduled</h2>
            {last && <p>Last run · {date(new Date(last.starts_at))}</p>}
          </>
        )}
        {!live && (
          <Link
            className="action"
            to={event ? "/runs/" + event.id : create}
            aria-label={
              event && !recap
                ? ["View run", event.title, event.location]
                    .filter(Boolean)
                    .join(" · ")
                : undefined
            }
          >
            {recap ? "View recap" : event ? "View run" : "Schedule a run"}{" "}
            <ArrowRight aria-hidden />
          </Link>
        )}
      </div>
      {recap && upcoming && (
        <Link className="text-link" to={"/runs/" + upcoming.id}>
          Next run · {date(new Date(upcoming.starts_at))} · {upcoming.title} →
        </Link>
      )}
      <section>
        <h2 className="eyebrow">
          {live ? "Current run" : "Group performance"}
        </h2>
        {!live && (
          <SectionTabs className="periods">
            {periods.map((p) => (
              <button
                key={p}
                aria-pressed={p === period}
                onClick={() => choose(p)}
              >
                {p}
              </button>
            ))}
          </SectionTabs>
        )}
        {error ? (
          <p role="alert">
            {error}
            <button onClick={retry}>Retry</button>
          </p>
        ) : !league ? (
          <p>Loading results…</p>
        ) : (
          <div className="numbers">
            <div>
              <b>{new Set(sample.flatMap((g) => [...g.a, ...g.b])).size}</b>
              Players
            </div>
            <div>
              <b>{sample.length}</b>Games
            </div>
            <div>
              {period === "Last run" || live ? (
                <>
                  <b>{sample.filter((g) => g.score_a !== null).length}</b>With
                  scores
                </>
              ) : (
                <>
                  <b>{new Set(sample.map((g) => g.event_id)).size}</b>Runs
                </>
              )}
            </div>
          </div>
        )}
      </section>
      {last && !recap && (
        <section>
          <h2 className="eyebrow">Last completed run</h2>
          <p>
            {date(new Date(last.starts_at))} · {last.game_count} games
          </p>
          {latest && (
            <Link
              className="text-link"
              to={`/runs/${last.id}/games/${latest.id}`}
            >
              Game {latest.sequence} · Side {latest.winner_side} won{" "}
              {latest.score_a !== null &&
                `(A ${latest.score_a}–${latest.score_b} B)`}
            </Link>
          )}
          <Link className="text-link" to={"/runs/" + last.id}>
            View recap ↗
          </Link>
        </section>
      )}
      {league && games.length > 0 && (
        <section>
          <h2 className="eyebrow">Leaderboard · All time</h2>
          {!leaders.length && <p>Qualify with {minimum} games.</p>}
          {leaders.map(({ place, line }) => (
            <Link
              className="leader"
              key={line.person.id}
              to={"/players/" + line.person.id}
            >
              {place}
              <span>{line.name}</span>
              <small>{line.gp} GP</small>
              {((line.rate ?? 0) * 100).toFixed(1)}%
            </Link>
          ))}
          <Link className="text-link" to="/stats?period=All+Time">
            All standings →
          </Link>
          {streak && streak.streak > 1 && (
            <>
              <h2 className="eyebrow">On a streak</h2>
              <p>
                {streak.name} has won {streak.streak} straight games.
              </p>
            </>
          )}
        </section>
      )}
      <div className="row">
        <Link className="text-link" to="/runs">
          All runs
        </Link>
        {event && (
          <Link className="text-link" to={create}>
            <Plus />
            Create run
          </Link>
        )}
      </div>
    </div>
  );
}
