import { StartRun } from "./runActions";
import { SectionTabs, Warning } from "./Precision";
import { resumeRuns } from "./courtStorage";
import { useLocation } from "react-router";
import { Recap } from "./RunRecap";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Pencil, Share, ChevronLeft } from "lucide-react";
import { local, statuses, zone, type Booking, type Attendance } from "./domain";
import { usePlay } from "./usePlay";
import { EventPlay } from "./EventPlay";
import type { Screen } from "./useRuns";
import { AttendancePanel, labels, groupPlayers } from "./Attendance";

const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: zone,
  hour: "numeric",
  minute: "2-digit",
});
const date = new Intl.DateTimeFormat("en-US", {
  timeZone: zone,
  weekday: "long",
  day: "numeric",
  month: "short",
});
const tabs = ["Overview", "Attendance", "Teams", "Games"];
export function RunDetails(
  props: Screen & { event: Booking; refresh: () => Promise<unknown> },
) {
  const { event: e, data } = props;
  const session = usePlay(data, e.id, props.refresh);
  const [query] = useSearchParams();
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
  return (
    <div className="run-details">
      <div className="row run-tools">
        <Link
          className="text-link"
          to={"/runs?day=" + local(e.starts_at).slice(0, 10)}
        >
          <ChevronLeft />
          Runs
        </Link>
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
        <Link className="text-link" aria-label="Edit run" to={root + "/edit"}>
          <Pencil size={20} />
        </Link>
      </div>
      {prefsFailed && (
        <Warning>
          Run saved. Device storage unavailable for personal team, rotation and
          scoring choices. Standard controls will apply.
        </Warning>
      )}
      {message && <p role="status">{message}</p>}
      {!(finished && tab === "Overview") && (
        <>
          <h1 className="app-page-title">{date.format(start)}</h1>
          <p className="when">
            <b>
              {clock.format(start)}
              {e.ends_at &&
                " – " +
                  (local(e.ends_at).slice(0, 10) !==
                  local(e.starts_at).slice(0, 10)
                    ? date.format(new Date(e.ends_at)) + " "
                    : "") +
                  clock.format(new Date(e.ends_at))}
            </b>{" "}
            {e.location && " · " + e.location}
          </p>
        </>
      )}
      <SectionTabs className="run-tabs" role="group" aria-label="Run sections">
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
          <div className="eyebrow">
            {statuses[e.status]} · Target {e.target_team_size}
          </div>
          <h2>{finished ? "Booking & RSVPs" : e.title}</h2>
          {finished && (
            <p>
              {date.format(start)} · {clock.format(start)}{" "}
              {e.ends_at && "– " + clock.format(new Date(e.ends_at))}
            </p>
          )}
          {(current || finished) && games ? (
            <>
              <h2 className="result">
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
          {e.status === "scheduled" && <StartRun {...props} />}
          {!current && !finished && e.status !== "cancelled" && (
            <Link className="text-link" to={root + "?court"}>
              Run Mode →
            </Link>
          )}
          <div className="numbers">
            {(["yes", "maybe", "no"] as Attendance["status"][]).map((k) => (
              <Link key={k} to={root + "?attendance=" + k}>
                <b>{groups[k].length}</b>
                {labels[k]}
              </Link>
            ))}
          </div>
          <div className="row">
            <h2>Roster</h2>
            <Link className="text-link" to={root + "?attendance=add"}>
              + Add players
            </Link>
          </div>
          <p>
            {groups.yes
              .slice(0, 3)
              .map((p) => p.display_name)
              .join(", ") || "No confirmed players yet."}
            {groups.yes.length > 3 && " +" + (groups.yes.length - 3) + " more"}
          </p>
          {e.notes && (
            <>
              <h2>Run notes</h2>
              <p className="whitespace-pre-wrap">{e.notes}</p>
            </>
          )}
          <Link
            className="action"
            to={
              current
                ? root + "?court"
                : to(
                    finished
                      ? "Games"
                      : e.status === "cancelled"
                        ? "Attendance"
                        : "Teams",
                  )
            }
          >
            {current
              ? resumeRuns(data.group_id, data.events).length > 1
                ? "Open Run Mode"
                : "Resume run"
              : finished
                ? "Review games"
                : e.status === "cancelled"
                  ? "Review attendance"
                  : "Team builder"}{" "}
            →
          </Link>
        </div>
      )}
      {tab === "Attendance" && (
        <AttendancePanel
          key={query.get("attendance")}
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
