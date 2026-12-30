import { sideName } from "./recap";
import { RunMode } from "./RunMode";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useNavigate } from "react-router";
import type { Booking } from "./domain";
import type { Screen } from "./useRuns";
import { teamName, roster, type Play, type Game } from "./play";
import { usePlay } from "./usePlay";
import { TeamBuilder } from "./TeamBuilder";
import { GameEditor } from "./GameEditor";
export function EventPlay({
  event,
  data,
  save,
  refresh,
  session,
  tab,
}: Screen & {
  session: ReturnType<typeof usePlay>;
  tab: string;
  event: Booking;
  refresh: () => Promise<unknown>;
}) {
  const { play, submit, busy, error, failed, load, pending, retry } = session;
  const [draft, open] = useState<{
    base: Play;
    original?: Game;
    pickup?: number;
    key: number;
  }>();
  const { game } = useParams();
  const navigate = useNavigate();
  const target = play?.games.find((g) => g.id === game);
  const selected = useRef<HTMLElement>(null);
  const [oldest, sort] = useState(false);
  const [archived, show] = useState(false);
  useEffect(() => {
    if (!game || !play) return;
    if (target) show(!!target.archived_at);
    const frame = requestAnimationFrame(() => {
      selected.current?.focus({ preventScroll: true });
      selected.current?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [game, !!play, target?.archived_at]);
  const [saved, mark] = useState("");
  const [starting, start] = useState(false);
  const alert = useRef<HTMLElement>(null);
  useEffect(() => {
    if (error || failed) alert.current?.focus();
  }, [error, failed]);
  const heading = useRef<HTMLHeadingElement>(null);
  function focus() {
    requestAnimationFrame(() => heading.current?.focus());
  }
  async function begin(pickup?: number) {
    start(true);
    const base = await load();
    if (base) {
      if (pickup !== undefined) {
        if (play?.revision !== base.revision || !base.teams[pickup]) {
          start(false);
          return false;
        }
        navigate("/runs/" + event.id + "?tab=Games");
      }
      open({ base, pickup, key: Date.now() });
      mark("");
      focus();
    }
    start(false);
    return !!base;
  }
  if (!play)
    return (
      <section>
        {failed ? (
          <button onClick={refresh}>
            Unable to load games. Refresh access
          </button>
        ) : (
          "Loading teams and games…"
        )}
      </section>
    );
  const snapshot = {
    ...data,
    players: play.players,
    attendance: play.attendance,
  };
  const members = roster(snapshot, event.id);
  const active = play.games.filter((g) => !g.archived_at);
  const history = archived ? play.games.filter((g) => g.archived_at) : active;
  const result = active.find((g) => g.id === saved);
  return (
    <>
      {(failed || error || busy) && (
        <section role="alert" ref={alert} tabIndex={-1}>
          {busy ? "Saving…" : error}
          {failed && (
            <button onClick={() => void load()}>Refresh teams and games</button>
          )}
          {pending && (
            <button disabled={busy} onClick={retry}>
              Retry submission
            </button>
          )}
        </section>
      )}
      <fieldset disabled={!!pending || busy || failed || starting}>
        {tab === "Court" && (
          <RunMode
            data={snapshot}
            event={event}
            play={play}
            session={session}
            roster={members}
            blocked={!!draft}
          />
        )}
        <div hidden={tab !== "Teams"}>
          <TeamBuilder
            event={event}
            play={play}
            roster={members}
            pickup={draft ? undefined : begin}
            submit={submit}
          />
        </div>
        <section className="history" hidden={tab !== "Games"}>
          {!draft &&
            event.status !== "cancelled" &&
            event.status !== "completed" && (
              <Link className="text-link" to={"/runs/" + event.id + "?court"}>
                Run Mode →
              </Link>
            )}
          <div className="row">
            <h2 tabIndex={-1} ref={heading}>
              Games ({active.length})
            </h2>
            {!draft &&
              (event.status === "cancelled" ? (
                <p>Reopen to record new games.</p>
              ) : (
                <button className="action" onClick={() => begin()}>
                  Add game
                </button>
              ))}
          </div>
          {draft && (
            <GameEditor
              key={draft.key}
              event={event.id}
              play={play}
              base={draft.base}
              original={draft.original}
              pickup={draft.pickup}
              data={snapshot}
              save={save}
              submit={submit}
              roster={members}
              reload={() => {
                if (confirm("Discard this draft and reload teams?"))
                  void begin();
              }}
              close={(id) => {
                mark(id ?? "");
                open(undefined);
                show(false);
                focus();
              }}
            />
          )}
          {result && (
            <p role="status">
              Game {result.sequence} saved.{" "}
              <button
                disabled={!!draft}
                onClick={() =>
                  submit(
                    {
                      op: "archive",
                      id: result.id,
                      version: result.version,
                      archived: true,
                    },
                    () => mark(""),
                  )
                }
              >
                Undo (archive)
              </button>
            </p>
          )}
          {!draft && event.status === "completed" && (
            <p className="recap-note">
              Missed games are added at the end of the run.
            </p>
          )}
          <div className="row">
            <button onClick={() => sort(!oldest)}>
              {oldest ? "Oldest first ↑" : "Newest first ↓"}
            </button>
            <button onClick={() => show(!archived)}>
              {archived ? "Active games" : "Archived games"}
            </button>
          </div>
          {game && !target && (
            <article ref={selected} tabIndex={-1} role="alert">
              Game unavailable.
            </article>
          )}
          {!history.length && (
            <p>{archived ? "No archived games." : "No games recorded."}</p>
          )}
          {(oldest ? [...history].reverse() : history).map((g) => (
            <article
              className="history-game"
              key={g.id}
              tabIndex={-1}
              ref={game === g.id ? selected : undefined}
            >
              <h3>
                Game {g.sequence} · {sideName(g, g.winner_side === "A" ? 0 : 1)}{" "}
                won {g.score_a === null && "· No score"}
              </h3>
              <div className="match-result">
                <span>
                  {sideName(g, 0)}
                  {g.winner_side === "A" && " ✓"}
                </span>{" "}
                <b>
                  {g.score_a === null ? "vs" : g.score_a + " – " + g.score_b}
                </b>{" "}
                <span>
                  {sideName(g, 1)}
                  {g.winner_side === "B" && " ✓"}
                </span>
              </div>
              <details open={game === g.id || undefined}>
                <summary>Actual lineups</summary>
                <p>
                  {g.lineup_kind} · {g.a.length} vs {g.b.length}{" "}
                  {g.version > 1 && " · v" + g.version}
                </p>
                {[g.a, g.b].map((line, i) => (
                  <p key={i}>
                    {sideName(g, i)} ({line.length}) ·{" "}
                    {line.map(members.name).join(", ")}
                  </p>
                ))}
                <p>
                  {g.source_team_a || g.source_team_b
                    ? "Started from " +
                      [g.source_team_a, g.source_team_b]
                        .map((n) => (n ? teamName(n - 1) : "Custom"))
                        .join(" vs ")
                    : "Custom lineups"}
                </p>
              </details>
              <div className="row">
                <Link
                  className="text-link"
                  to={"/runs/" + event.id + "/games/" + g.id}
                >
                  Game link
                </Link>
                {!archived && (
                  <button
                    disabled={!!draft}
                    onClick={() => {
                      open({ base: play, original: g, key: Date.now() });
                      focus();
                    }}
                  >
                    Correct
                  </button>
                )}
                <button
                  disabled={!!draft}
                  onClick={() => {
                    if (
                      archived ||
                      confirm(
                        "Archive Game " +
                          g.sequence +
                          "? Its result will leave the standings until restored.",
                      )
                    )
                      submit(
                        {
                          op: "archive",
                          id: g.id,
                          version: g.version,
                          archived: !archived,
                        },
                        () => {
                          mark("");
                          show(false);
                        },
                      );
                  }}
                >
                  {archived ? "Restore" : "Archive"}
                </button>
              </div>
            </article>
          ))}
        </section>
      </fieldset>
    </>
  );
}
