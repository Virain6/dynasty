import { Warning, SectionTabs } from "./Precision";
import { resumeRuns } from "./courtStorage";
import { title, indices } from "./court";
import { Link } from "react-router";
import { confirmed, zone, type Booking } from "./domain";
import { context, nextBooking, preview } from "./context";
import { useTabValue, Resume } from "./Navigation";
import { provisionalGames, type League } from "./stats/analytics";
import { useStats } from "./stats/useStats";
import {
  type WindowChoice,
  periods,
  seasonLeaders,
  sampleFor,
  insights,
  type Insight,
} from "./homeStats";
import { useState, useMemo, useEffect, useRef } from "react";
import type { Screen } from "./useRuns";
import { readPlay } from "./data";
import { sideName, summarizeRun, recordText, percent } from "./recap";
import type { Play } from "./play";
import { StartRun } from "./runActions";
import "./home.css";

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: zone, ...options }).format;
const date = fmt({ month: "short", day: "numeric" }),
  time = fmt({ hour: "numeric", minute: "2-digit" });
function Slides({ items, label }: { items: Insight[]; label: string }) {
  const [slide, select] = useState(0),
    touch = useRef([0, 0]);
  if (!items.length) return null;
  const i = Math.min(slide, items.length - 1),
    current = items[i];
  return (
    <div
      className="insights"
      onTouchStart={(e) => {
        const t = e.touches[0];
        touch.current = [t.clientX, t.clientY];
      }}
      onTouchEnd={(e) => {
        const t = e.changedTouches[0],
          dx = t.clientX - touch.current[0];
        if (Math.abs(dx) > Math.max(45, Math.abs(t.clientY - touch.current[1])))
          select((i + (dx < 0 ? 1 : -1) + items.length) % items.length);
      }}
    >
      <div className="row">
        <span className="eyebrow">{label}</span>
        {items.length > 1 && (
          <div>
            {items.map((item, j) => (
              <button
                key={item.label}
                aria-label={label + " " + (j + 1) + " of " + items.length}
                aria-current={i === j}
                onClick={() => select(j)}
              >
                ●
              </button>
            ))}
          </div>
        )}
      </div>
      <div aria-live="polite">
        <b>{current.value}</b>
        <p>{current.label}</p>
        <small>{current.detail}</small>
      </div>
    </div>
  );
}
function useDetail(data: Screen["data"], event?: Booking) {
  const [result, set] = useState<{
    data: Screen["data"];
    event: Booking;
    play: Play;
  }>();
  useEffect(() => {
    if (!event) return;
    let ok = true;
    void readPlay(event.id)
      .then((play) => {
        if (
          ok &&
          play &&
          Array.isArray(play.games) &&
          play.games.every(
            (g) => g.event_id === event.id && g.group_id === data.group_id,
          )
        )
          set({ data, event, play });
      })
      .catch(() => {
        /* Results remain available through the validated stats snapshot. */
      });
    return () => {
      ok = false;
    };
  }, [data, event]);
  return result?.data === data && result.event === event
    ? result.play
    : undefined;
}
function Group({
  league,
  events,
  now,
  last,
  recap,
  play,
}: {
  league: League;
  events: Booking[];
  now: number;
  last?: Booking;
  recap: boolean;
  play?: Play;
}) {
  const [period, choose] = useTabValue<WindowChoice>("home.period", "Last 10");
  const [minimum] = useTabValue("stats.minimum", provisionalGames);
  const [teams, toggle] = useState(false);
  const { games, year, season, runs, players } = useMemo(
    () => sampleFor(league, events, now, period),
    [league, events, now, period],
  );
  const leaders = useMemo(
    () => seasonLeaders(league, season, minimum),
    [league, season, minimum],
  );
  const slides = useMemo(
    () =>
      insights(league, games).filter(
        (s) => !recap || period !== "Last run" || s.scored,
      ),
    [league, games, period, recap],
  );
  const latest = league.games
    .filter((g) => g.event_id === last?.id)
    .slice(-3)
    .reverse();
  const summary = useMemo(() => {
    try {
      return play && last ? summarizeRun(play, last, league.group) : undefined;
    } catch {
      return undefined;
    }
  }, [play, last, league.group]);
  const link = "/runs/" + last?.id;
  return (
    <>
      <section>
        <h2>Group performance</h2>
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
        <div className="numbers">
          {games.length ? (
            <>
              <div>
                <b>{players}</b>Players
              </div>
              <div>
                <b>{games.length}</b>Games
              </div>
              <div>
                <b>{runs}</b>Runs
              </div>
            </>
          ) : (
            <p>
              No games recorded in this sample. Results appear after games are
              saved.
            </p>
          )}
        </div>
        <small>
          {
            {
              "Last run": "Last completed run",
              "Last 10": "Last 10 completed runs",
              Season: year + " season",
              "All time": "All recorded runs",
            }[period]
          }
        </small>
        <Slides key={period} items={slides} label="Featured stat" />
      </section>
      {last && !recap && (
        <section>
          <div className="row">
            <h2>Latest results</h2>
            <small>{date(new Date(last.starts_at))}</small>
          </div>
          <SectionTabs className="result-tabs">
            <button aria-pressed={!teams} onClick={() => toggle(false)}>
              Recent games
            </button>
            <button aria-pressed={teams} onClick={() => toggle(true)}>
              Team standings
            </button>
          </SectionTabs>
          {teams ? (
            <>
              {summary?.records.map((t) => (
                <Link className="result-row" to={link} key={t.name}>
                  <span>{t.name}</span>
                  <b>{recordText(t)}</b>
                  <span>{((100 * t.w) / (t.w + t.l)).toFixed(1)}%</span>
                </Link>
              ))}
              {!summary?.records.length && (
                <p>No shared team records available.</p>
              )}
              {!!summary?.custom && (
                <small>
                  {summary.custom} games with custom lineups · only named sides
                  ranked
                </small>
              )}
            </>
          ) : latest.length ? (
            latest.map((g) => {
              const full = play?.games.find(
                (p) =>
                  p.id === g.id && p.version === g.version && !p.archived_at,
              );
              const name = (i: number) =>
                full ? sideName(full, i) : i ? "Side B" : "Side A";
              const a = g.winner_side === "A";
              return (
                <Link
                  key={g.id}
                  aria-label={
                    "Game " + g.sequence + " · " + name(a ? 0 : 1) + " won"
                  }
                  className="result-row"
                  to={link + "/games/" + g.id}
                >
                  <span>{name(a ? 0 : 1)}</span>
                  <b>
                    {g.score_a === null
                      ? "Won"
                      : a
                        ? g.score_a + " – " + g.score_b
                        : g.score_b + " – " + g.score_a}
                  </b>
                  <span>{name(a ? 1 : 0)}</span>
                </Link>
              );
            })
          ) : (
            <p>No games recorded</p>
          )}
          <Link className="text-link" to={link}>
            View recap ↗
          </Link>
        </section>
      )}
      <section>
        <h2>Season leaders</h2>
        <small>
          {year} · Minimum {minimum} games
        </small>
        {!leaders.length && (
          <p>No player has reached the minimum this season.</p>
        )}
        {leaders.map(({ place, line }) => (
          <Link className="leader" key={line.id} to={"/players/" + line.id}>
            <small>{place}</small>
            <span>
              {line.name}
              <small>{recordText(line)}</small>
            </span>
            <span className="form-strip">
              {line.history.slice(-5).map((a) => (
                <b
                  key={a.game.id}
                  data-win={a.win}
                  aria-label={a.win ? "Win" : "Loss"}
                >
                  {a.win ? "W" : "L"}
                </b>
              ))}
            </span>
            <em>{percent(line)}</em>
          </Link>
        ))}
        <Link className="text-link" to="/stats?period=This+Year&view=leaders">
          All standings →
        </Link>
      </section>
    </>
  );
}
function Active({
  data,
  runs,
  league,
}: {
  data: Screen["data"];
  runs: ReturnType<typeof resumeRuns>;
  league?: League;
}) {
  const { draft: stored, event: e } = runs[0],
    activePlay = useDetail(data, runs.length === 1 && stored ? e : undefined),
    submitted = activePlay?.games.some((g) => g.submission_id === stored?.id),
    d = submitted ? undefined : stored,
    venue = e.location || e.title;
  const games = league?.games.filter((g) => g.event_id === e.id);
  const played = games?.length
    ? new Set(games.flatMap((g) => [...g.a, ...g.b])).size
    : 0;
  const scored =
    d &&
    (d.phase === "score" ||
      d.phase === "watch" ||
      (d.phase === "live" && d.scores.some(Boolean)) ||
      (d.phase === "result" && d.scored && d.scores.every(Boolean)));
  const multiple = runs.length > 1,
    setup = d?.phase === "setup",
    between = setup && d.sequence > 0;
  const matchup =
    d?.between && activePlay && activePlay.revision !== d.revision
      ? "Shared teams changed · review matchup"
      : d?.slots.map(title).join(" vs ");
  const stale =
    d &&
    activePlay &&
    !d.between &&
    (d.reviewed !== activePlay.revision ||
      activePlay.games.some((g) => g.sequence > d.sequence));
  const pool = confirmed(data, e.id).length;
  return (
    <>
      <div className="eyebrow">
        {multiple ? (
          "In progress"
        ) : scored ? (
          <>
            <span className="pulse">●</span> Live · Game {d.sequence + 1}
          </>
        ) : between ? (
          "Between games"
        ) : (
          "In progress"
        )}
      </div>
      {multiple ? (
        <>
          <h2>{runs.length} active runs</h2>
          <b>
            {runs.map((r) => r.event.location || r.event.title).join(" & ")}
          </b>
          <p>Select the run you want to open.</p>
        </>
      ) : !d ? (
        <>
          <h2>{venue}</h2>
          <b>
            {e.game_count} recorded games
            {played ? " · " + played + " players" : ""}
          </b>
          <p>
            {submitted
              ? "Game recorded · review the latest results"
              : "Live score unavailable on this device"}
          </p>
        </>
      ) : (
        <>
          {scored ? (
            <div className="home-score">
              {(d.reverse ? [1, 0] : indices).map((i) => (
                <div key={i}>
                  {title(d.slots[i], i)}
                  <strong>{d.scores[i].padStart(2, "0")}</strong>
                </div>
              ))}
            </div>
          ) : (
            <h2>
              {setup
                ? between
                  ? "Up next"
                  : "Team setup"
                : "Game " + (d.sequence + 1)}
            </h2>
          )}
          <b>
            {scored
              ? venue + " · " + d.sides.flat().length + " on court"
              : setup && !between
                ? venue + " · " + pool + " going"
                : matchup}
          </b>
          <p>
            {scored
              ? "Live score on this device"
              : setup && !between
                ? e.target_team_size +
                  "v" +
                  e.target_team_size +
                  " target" +
                  (activePlay?.teams.length
                    ? " · " + activePlay.teams.length + " saved teams"
                    : "")
                : venue + " · " + e.game_count + " games completed"}
          </p>
        </>
      )}
      {stale && <Warning>Local draft · review changes before saving.</Warning>}
      <Resume
        home
        runs={runs}
        label={
          !d
            ? "View active run"
            : between
              ? "Next game"
              : setup
                ? "Continue setup"
                : "Resume game"
        }
      />
    </>
  );
}
export function Home({
  data,
  save,
  now,
  create,
}: Screen & { now: number; create: string }) {
  const runs = resumeRuns(data.group_id, data.events);
  const {
    event: e,
    last,
    upcoming,
    live,
    dayOf,
    recap,
  } = context(data.events, now, runs[0]?.event);
  const { league, error, retry } = useStats(data, "All Time", "", "");
  const play = useDetail(data, last);
  const hint = !e ? nextBooking(data.events, now) : undefined;
  const start = e && new Date(e.starts_at),
    next = e && preview(e, now);
  const path = "/runs/" + e?.id;
  const recent = league?.games.filter((g) => g.event_id === last?.id) ?? [];
  const teams = new Set(
    play?.games
      .filter((g) => !g.archived_at)
      .flatMap((g) =>
        [g.source_team_a, g.source_team_b]
          .filter(Boolean)
          .map((t) => g.source_soft_revision + "-" + t),
      ),
  );
  return (
    <div className="home">
      <h1 className="sr-only">Home</h1>
      <div
        className={
          "feature " +
          (live
            ? "active-run"
            : dayOf
              ? "today-run"
              : recap
                ? "finished"
                : e
                  ? "upcoming"
                  : "empty")
        }
      >
        {live ? (
          <Active data={data} runs={runs} league={league} />
        ) : e && start && next ? (
          recap ? (
            <>
              <div className="eyebrow">Run complete</div>
              <h2>
                {e.game_count} {e.game_count === 1 ? "game" : "games"}
              </h2>
              <b>
                {date(start)} · {e.location || e.title}
              </b>
              {recent.length > 0 && (
                <p>
                  {new Set(recent.flatMap((g) => [...g.a, ...g.b])).size}{" "}
                  players{teams.size ? " · " + teams.size + " teams" : ""}
                </p>
              )}
              <Link className="action" to={path}>
                View recap →
              </Link>
              {league && (
                <Slides
                  key={e.id}
                  items={insights(league, recent, true)}
                  label="Run highlight"
                />
              )}
              {!!e.game_count && (
                <Link
                  className="text-link"
                  to={path}
                  state={{ previewRecap: true }}
                >
                  Share recap ↗
                </Link>
              )}
              {upcoming && (
                <Link className="text-link" to={"/runs/" + upcoming.id}>
                  Next run · {date(new Date(upcoming.starts_at))} ·{" "}
                  {upcoming.title} →
                </Link>
              )}
            </>
          ) : (
            <>
              <div className="eyebrow">
                {dayOf ? "Game day" : "Upcoming run"}
                {next.start && next.minutes > 0
                  ? " · starts in " + next.minutes + " min"
                  : ""}
              </div>
              <h2>{next.title}</h2>
              <b>
                {date(start)} · {time(start)}
              </b>
              <p>
                {e.location || e.title} · {confirmed(data, e.id).length} going ·{" "}
                {
                  data.attendance.filter(
                    (a) => a.event_id === e.id && a.status === "maybe",
                  ).length
                }{" "}
                maybe
              </p>
              {next.start ? (
                <>
                  <StartRun data={data} event={e} save={save} />
                  <Link className="text-link" to={path}>
                    View run details ↗
                  </Link>
                </>
              ) : (
                <Link
                  className="action"
                  to={path}
                  aria-label={"View run · " + e.title}
                >
                  View run →
                </Link>
              )}
            </>
          )
        ) : hint ? (
          <>
            <div className="eyebrow">Suggested next run</div>
            <h2>Run it back.</h2>
            <b>
              {date(hint.time)} · {time(hint.time)}
            </b>
            <p>
              {hint.venue} ·{" "}
              {hint.duration % 60
                ? hint.duration + " min"
                : hint.duration === 60
                  ? "1 hour"
                  : hint.duration / 60 + " hours"}
            </p>
            <Link
              className="action"
              to={"/runs/new?day=" + hint.date + "&suggested"}
            >
              Schedule run →
            </Link>
            <Link className="text-link" to={create}>
              Create a different run ↗
            </Link>
          </>
        ) : (
          <>
            <div className="eyebrow">Next run</div>
            <h2>Let’s play.</h2>
            <b>Nothing scheduled yet.</b>
            <p>
              {last ? "Schedule your next run." : "Schedule your first run."}
            </p>
            <Link className="action" to={create}>
              Create run →
            </Link>
          </>
        )}
      </div>
      {error ? (
        <p role="alert">
          {error}
          <button onClick={retry}>Retry</button>
        </p>
      ) : !league ? (
        <p>Loading results…</p>
      ) : (
        <Group
          league={league}
          events={data.events}
          now={now}
          last={last}
          recap={recap}
          play={play}
        />
      )}
      <div className="row">
        <Link className="text-link" to="/runs">
          All runs
        </Link>
        {e && (
          <Link className="text-link" to={create}>
            + Create run
          </Link>
        )}
      </div>
    </div>
  );
}
