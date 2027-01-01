import { BookingStatus } from "./BookingStatus";
import { Panel } from "./BookingSheets";
import { differences, roster, teamName } from "./play";
import { title } from "./court";
import { useContext } from "react";
import { AccountIdentity, readDefaults } from "./preferences";
import { StartRun } from "./runActions";
import { SectionTabs, Warning } from "./Precision";
import { resumeRuns } from "./courtStorage";
import { useLocation } from "react-router";
import { Recap } from "./RunRecap";
import { useState, useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Ellipsis, Share, ChevronLeft, RefreshCw } from "lucide-react";
import { local, statuses, zone, type Booking, today } from "./domain";
import { usePlay } from "./usePlay";
import { EventPlay } from "./EventPlay";
import type { Screen } from "./useRuns";
import { AttendancePanel, labels, groupPlayers, keys } from "./Attendance";

const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: zone,
  hour: "numeric",
  minute: "2-digit",
});
const date = new Intl.DateTimeFormat("en-US", {
  timeZone: zone,
  weekday: "short",
  day: "numeric",
  month: "short",
});
const tabs = ["Overview", "Attendance", "Teams", "Games"];
export function RunDetails(
  props: Screen & { event: Booking; refresh: () => Promise<unknown> },
) {
  const { event: e, data } = props;
  const session = usePlay(data, e.id, props.refresh);
  const [query, setQuery] = useSearchParams();
  const { game } = useParams();
  const [message, notify] = useState("");
  const tab = game
    ? "Games"
    : query.has("court")
      ? "Court"
      : query.has("attendance")
        ? "Attendance"
        : (tabs.find((t) => t === query.get("tab")) ?? "Overview");
  const prefsFailed = useLocation().state?.preferencesFailed;
  const root = "/runs/" + e.id;
  const to = (t: string) => root + (t === "Overview" ? "" : "?tab=" + t);
  const groups = groupPlayers(data, e.id);
  const current = e.status === "in_progress",
    finished = e.status === "completed";
  const games = session.play?.games.filter((g) => !g.archived_at);
  const last = games?.reduce(
    (a, b) => (a.sequence > b.sequence ? a : b),
    games[0],
  );
  const counts = new Map<string, number>();
  for (const g of games ?? [])
    for (const id of [...g.a, ...g.b])
      counts.set(id, (counts.get(id) ?? 0) + 1);
  const start = new Date(e.starts_at);
  const [menu, show] = useState(""),
    [version, versionAtOpen] = useState(0);
  const cancelled = e.status === "cancelled",
    scheduled = e.status === "scheduled",
    gameDay = local(e.starts_at).slice(0, 10) === today();
  const teams = session.play?.teams ?? [],
    { pool, name } = roster(data, e.id);
  const n = pool.length,
    size = e.target_team_size,
    full = Math.floor(n / size);
  const review = teams.length > 0 && differences(teams, pool).stale;
  const draft = resumeRuns(data.group_id, [e])[0]?.draft;
  const live =
    draft &&
    current &&
    session.play &&
    !session.failed &&
    !session.play.games.some(
      (g) => g.submission_id === draft.id || g.sequence > draft.sequence,
    )
      ? draft
      : undefined;
  const prefs = readDefaults(useContext(AccountIdentity).id, e.id);
  const detail = tab === "Overview",
    pre = scheduled && detail,
    attend = tab === "Attendance",
    filter = query.get("attendance");
  const future = Date.parse(e.starts_at) > Date.now();
  const pin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const marker = pin.current;
    if (!marker || !detail) return;
    const observer = new IntersectionObserver(([entry]) =>
      marker.nextElementSibling?.classList.toggle(
        "stuck",
        !entry.isIntersecting && entry.boundingClientRect.top < 0,
      ),
    );
    observer.observe(marker);
    return () => observer.disconnect();
  }, [detail]);
  const counters = (
    <div className="rsvp-counts">
      {keys.map((k) => (
        <Link
          key={k}
          aria-current={filter === k ? "true" : undefined}
          aria-label={labels[k] + " · " + groups[k].length}
          to={filter === k ? to("Attendance") : root + "?attendance=" + k}
        >
          <b>{groups[k].length}</b>
          {labels[k]}
        </Link>
      ))}
    </div>
  );
  return (
    <div
      className={
        "run-details " +
        (detail && !cancelled ? "photographic " : "") +
        (attend ? "attendance-page" : "")
      }
      data-tab={tab}
    >
      <div className="row run-tools">
        <Link
          className="text-link"
          to={"/runs?day=" + local(e.starts_at).slice(0, 10)}
        >
          <ChevronLeft />
          Runs
        </Link>
        {attend && (
          <button aria-label="Refresh" onClick={props.refresh}>
            <RefreshCw size={18} />
          </button>
        )}
        <button
          aria-label="Share link"
          onClick={async () => {
            const url = location.href.split("#")[0] + "#" + root;
            try {
              if (navigator.share)
                await navigator.share({ title: e.title, url });
              else {
                await navigator.clipboard.writeText(url);
                notify("Link copied.");
              }
            } catch (err) {
              if ((err as Error).name !== "AbortError") notify(url);
            }
          }}
        >
          <Share size={20} />
        </button>
        <button
          aria-label="Manage run"
          onClick={() => {
            versionAtOpen(e.version);
            show("Manage run");
          }}
        >
          <Ellipsis />
        </button>
      </div>
      {menu && version !== e.version && (
        <Warning>
          Booking changed. Review the latest details.{" "}
          <button onClick={() => show("")}>Dismiss</button>
        </Warning>
      )}
      {menu &&
        version === e.version &&
        (menu === "status" ? (
          <BookingStatus {...props} close={() => show("")} />
        ) : (
          <Panel title="Manage run" close={() => show("")}>
            {(scheduled || current) && (
              <Link className="pick" to={root + "/edit"}>
                Edit run
              </Link>
            )}
            {!current && (
              <Link className="pick" to={"/runs/new?copy=" + e.id}>
                Duplicate booking
              </Link>
            )}
            {finished && (
              <Link className="pick" to={to("Games")}>
                Review games
              </Link>
            )}
            {(scheduled || current || (cancelled && future)) && (
              <button
                className={cancelled ? "pick" : "pick danger"}
                onClick={() => show("status")}
              >
                {cancelled
                  ? "Restore booking"
                  : current
                    ? "End run"
                    : "Cancel run"}
              </button>
            )}
          </Panel>
        ))}
      {prefsFailed && (
        <Warning>
          Run saved. Device storage unavailable for personal team, rotation and
          scoring choices. Standard controls will apply.
        </Warning>
      )}
      {message && <p role="status">{message}</p>}
      {detail && (
        <div className="eyebrow">
          {scheduled
            ? gameDay
              ? "Game day"
              : "Upcoming"
            : finished
              ? "Run complete"
              : statuses[e.status]}
        </div>
      )}
      {
        <>
          <h1 className="app-page-title">
            {attend
              ? date.format(start).split(", ")[1]
              : detail && finished
                ? e.game_count + (e.game_count === 1 ? " game" : " games")
                : detail && live && live.phase !== "setup"
                  ? "Game " + (live.sequence + 1)
                  : date.format(start)}
          </h1>
          <p className="when">
            <b>
              {detail && (finished || live) && date.format(start) + " · "}
              {clock.format(start)}
              {e.ends_at &&
                " – " +
                  (local(e.ends_at).slice(0, 10) !==
                  local(e.starts_at).slice(0, 10)
                    ? date.format(new Date(e.ends_at)) + " "
                    : "") +
                  clock.format(new Date(e.ends_at))}
            </b>{" "}
            {e.location && (detail ? "" : " · ") + e.location}
          </p>
        </>
      }
      {(pre || attend) && counters}
      <div ref={pin} aria-hidden />
      <div className={"pinned-run " + (detail ? "with-context" : "")}>
        {detail && (
          <div className="compact-context">
            {date.format(start)} · {clock.format(start)}
          </div>
        )}
        <SectionTabs
          className="run-tabs"
          role="group"
          aria-label="Run sections"
        >
          {tabs.map((t) => (
            <Link
              key={t}
              to={to(t)}
              aria-current={t === tab ? "page" : undefined}
              onClick={() => window.scrollTo(0, 0)}
            >
              {t}
              {t === "Attendance" && (
                <span className="sr-only"> ({groups.yes.length})</span>
              )}
            </Link>
          ))}
        </SectionTabs>
      </div>
      {finished &&
        tab === "Overview" &&
        session.play &&
        !session.failed &&
        !session.pending && (
          <Recap
            key={e.id}
            event={e}
            play={session.play}
            group={data.group_id}
          />
        )}
      {tab === "Overview" && (
        <div className="overview">
          {scheduled && (
            <>
              <p>
                {teams.length
                  ? teams.length +
                    " teams saved · " +
                    (teams.every((t) => t.length === teams[0].length)
                      ? teams[0].length + " players each"
                      : teams.map((t) => t.length).join(" / "))
                  : full < 2
                    ? 2 * size - n + " more for two teams of " + size
                    : "Enough for " +
                      full +
                      " teams of " +
                      size +
                      (n % size ? " · " + (n % size) + " extra" : "")}
              </p>
              {review && (
                <Warning>
                  Attendance changed. Review saved teams before play.
                </Warning>
              )}
              {teams.length && !review ? (
                <StartRun {...props} />
              ) : (
                <Link
                  className="action"
                  to={to(gameDay || review ? "Teams" : "Attendance")}
                >
                  {review
                    ? "Review teams"
                    : gameDay
                      ? "Generate teams"
                      : "Manage attendance"}{" "}
                  →
                </Link>
              )}
              <div className="row">
                <h2>Team setup</h2>
                <Link to={to("Teams")}>View teams</Link>
              </div>
              <p>
                {size}v{size} ·{" "}
                {prefs.generation === "manual" ? "Manual" : "Random"}
              </p>
              {teams.map((team, i) => (
                <p key={i}>
                  <b>{teamName(i)}</b> · {team.map((id) => name(id)).join(", ")}
                </p>
              ))}
            </>
          )}
          {live &&
            (["score", "watch"].includes(live.phase) ? (
              <>
                <div className="row">
                  <span className="eyebrow">Live score</span>
                  <small>This device</small>
                </div>
                <div className="home-score">
                  {(live.reverse ? [1, 0] : [0, 1]).map((i) => (
                    <div key={i}>
                      {title(live.slots[i], i)}
                      <strong>{live.scores[i].padStart(2, "0")}</strong>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p>{live.slots.map(title).join(" vs ")}</p>
            ))}
          {current && (
            <>
              <p>
                {games?.length ?? e.game_count} games completed
                {games && " · " + counts.size + " players"}
              </p>
              <Link className="action" to={root + "?court"}>
                {resumeRuns(data.group_id, data.events).length > 1
                  ? "Open Run Mode"
                  : "Resume run"}{" "}
                →
              </Link>
              <div className="row">
                {teams.map((team, i) => (
                  <Link to={to("Teams")} key={i}>
                    {teamName(i)} · {team.length}
                  </Link>
                ))}
              </div>
            </>
          )}
          {cancelled && (
            <>
              <p>{e.cancellation_note || "This run was cancelled."}</p>
              <Link className="action" to={"/runs/new?copy=" + e.id}>
                Duplicate booking
              </Link>
              {future && (
                <button
                  onClick={() => {
                    versionAtOpen(e.version);
                    show("status");
                  }}
                >
                  Restore booking
                </button>
              )}
            </>
          )}
          <p className="booking-name">
            {finished ? "Booking & RSVPs" : e.title}
          </p>
          {finished && (
            <p>
              {date.format(start)} · {clock.format(start)} · {e.location}
            </p>
          )}
          {(current || finished) && games ? (
            <>
              <h2 className={current ? "sr-only" : "result"}>
                {games.length} games · {counts.size} players
              </h2>
              {last && (
                <Link to={root + "/games/" + last.id} className="text-link">
                  Last game · {last.winner_side} won
                  {last.score_a !== null &&
                    " · A " + last.score_a + " – " + last.score_b + " B"}{" "}
                  ↗
                </Link>
              )}
            </>
          ) : null}
          {!scheduled && (
            <details>
              <summary>Attendance · {groups.yes.length} going</summary>
              {counters}
            </details>
          )}
          {scheduled && (
            <Link className="text-link" to={root + "?attendance=add"}>
              + Add players
            </Link>
          )}
          {e.notes && (
            <>
              <h2>Run notes</h2>
              <p className="whitespace-pre-wrap">{e.notes}</p>
            </>
          )}
          {scheduled && (!teams.length || review) && <StartRun {...props} />}
          {scheduled && (
            <Link className="text-link" to={root + "?court"}>
              Run Mode →
            </Link>
          )}
          {finished && (
            <Link className="action" to={to("Games")}>
              Review games →
            </Link>
          )}
        </div>
      )}
      {tab === "Attendance" && (
        <AttendancePanel
          leave={() => {
            if (filter === "add")
              setQuery({ tab: "Attendance" }, { replace: true });
          }}
          {...props}
          event={e.id}
          filter={query.get("attendance")}
          counts={finished && games ? counts : undefined}
        />
      )}
      <EventPlay {...props} session={session} tab={tab} />
    </div>
  );
}
