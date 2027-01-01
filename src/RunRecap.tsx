import { Sheet } from "./Precision";
import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useLocation } from "react-router";
import type { Booking } from "./domain";
import type { Play } from "./play";
import { summarizeRun, percent, recordText, type Summary } from "./recap";
import { poster, stamp } from "./poster";
import { sharePages, type Format } from "./recap";
import "./recap.css";

function Preview({
  event,
  summary,
  format,
  player,
  page,
}: {
  event: Booking;
  summary: Summary;
  format: Format;
  player: string;
  page: number;
}) {
  const [image, set] = useState<{ file: File; url: string }>();
  const [error, report] = useState("");
  useEffect(() => {
    let cancelled = false,
      url = "";
    poster(event, summary, format, player, page)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        set({
          file: new File(
            [blob],
            "dynasty-" +
              format.toLowerCase().replaceAll(" ", "-") +
              "-" +
              (page + 1) +
              ".png",
            { type: "image/png" },
          ),
          url,
        });
      })
      .catch(() => {
        if (!cancelled) report("Unable to prepare image. Close and try again.");
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [event, summary, format, player, page]);
  if (!image) return <p role="status">{error || "Preparing image…"}</p>;
  const files = [image.file];
  return (
    <>
      <img src={image.url} alt={format + " preview for " + event.title} />
      <div className="row">
        <a className="action" download={image.file.name} href={image.url}>
          Save image
        </a>
        {navigator.canShare?.({ files }) && (
          <button
            onClick={async () => {
              try {
                await navigator.share({ files });
              } catch (err) {
                if ((err as Error).name !== "AbortError")
                  report("Share unavailable. Save the image instead.");
              }
            }}
          >
            Share image
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export function Recap({
  event,
  play,
  group,
}: {
  event: Booking;
  play: Play;
  group: string;
}) {
  const summary = useMemo(() => {
    try {
      return summarizeRun(play, event, group);
    } catch {
      return null;
    }
  }, [play, event, group]);
  const [player, select] = useState("");
  const [format, choose] = useState<Format>("Run summary");
  const [requested, turn] = useState(0);
  const pages = summary ? sharePages(summary, format) : 0;
  const page = Math.max(0, Math.min(requested, pages - 1));
  useEffect(() => {
    if (requested !== page) turn(page);
  }, [requested, page]);
  const [sharing, open] = useState(!!useLocation().state?.previewRecap);
  const dialog = useRef<HTMLDialogElement>(null);
  const p = summary?.board.find((p) => p.id === player);
  const ready = summary?.count && (format !== "Player performance" || p);
  useEffect(() => {
    if (sharing && ready) dialog.current?.showModal();
    else if (sharing) open(false);
  }, [sharing, ready]);
  const root = "/runs/" + event.id;
  if (!summary)
    return (
      <p role="alert">Recap unavailable. Refresh to check the game records.</p>
    );
  const { count, board, records, custom, leaders, closest, longest, streaks } =
    summary;

  return (
    <div className="recap">
      {count > 0 && (
        <div className="overview session-summary">
          <h2>Session summary</h2>
          <p>
            {board.length} players
            {records.length > 0 && " · " + records.length + " teams"} · {count}{" "}
            games
          </p>
          <button
            className="action"
            onClick={(e) => {
              const next = e.currentTarget.parentElement
                ?.nextElementSibling as HTMLElement;
              next.focus({ preventScroll: true });
              next.scrollIntoView();
            }}
          >
            View recap →
          </button>
          {count > 0 && (
            <>
              <h2>Run highlights</h2>
              <p>
                Most wins · {leaders.map((l) => l.name).join(", ")} ·{" "}
                {leaders[0]?.w}
              </p>
              <p>
                Longest streak · {streaks.map((l) => l.name).join(", ")} ·{" "}
                {longest}
              </p>
            </>
          )}
        </div>
      )}
      <div className="recap-hero" tabIndex={-1}>
        <h1>Run recap</h1>
        <p>{stamp(event)}</p>
        <small>{event.title}</small>
      </div>
      {count > 0 ? (
        <>
          <div className="recap-switch">
            <button aria-pressed={!p} onClick={() => select("")}>
              Group
            </button>
            <select
              aria-label="Player recap"
              value={p?.id ?? ""}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Choose player</option>
              {board.map((line) => (
                <option key={line.id} value={line.id}>
                  {line.name}
                </option>
              ))}
            </select>
          </div>
          {p ? (
            <>
              <h2>{p.name}</h2>
              <div className="recap-numbers player-numbers">
                <span>
                  <b>{p.w}</b> Wins
                </span>
                <span>
                  <b>{p.l}</b> Losses
                </span>
                <span>
                  <b>{percent(p)}</b> Win rate
                </span>
              </div>
              <h2>Game by game</h2>
              <div className="recap-results">
                {p.history.map(({ game, win }) => (
                  <Link
                    key={game.id}
                    to={root + "/games/" + game.id}
                    aria-label={
                      "Game " + game.sequence + (win ? " win" : " loss")
                    }
                  >
                    {win ? "W" : "L"}
                    <small>{game.sequence}</small>
                  </Link>
                ))}
              </div>
              <h2>This run</h2>
              <div className="recap-line">
                Current streak{" "}
                <b>
                  {Math.abs(p.streak)}
                  {p.streak > 0 ? "W" : "L"}
                </b>
              </div>
              <div className="recap-line">
                Longest win streak <b>{p.best}</b>
              </div>
            </>
          ) : (
            <>
              <div className="recap-numbers">
                <b>{board.length}</b> Players <b>{count}</b>{" "}
                {count === 1 ? "Game" : "Games"}
              </div>
              {!!records.length && (
                <>
                  <h2>Team records</h2>
                  {records.map((t) => (
                    <div key={t.name} className="recap-line team-record">
                      {t.name}
                      <b>{recordText(t)}</b>
                    </div>
                  ))}
                </>
              )}
              {!!custom && (
                <p className="recap-note">
                  {custom} {custom === 1 ? "game includes" : "games include"}{" "}
                  custom sides. Only named sides count toward team records.
                </p>
              )}
              <h2>Most wins {leaders.length > 1 && "· Tied"}</h2>
              {leaders.map((line) => (
                <button
                  key={line.id}
                  className="recap-line"
                  onClick={() => select(line.id)}
                >
                  {line.name}
                  <b>{recordText(line)}</b>
                </button>
              ))}
            </>
          )}
          <div className="recap-actions">
            <Link className="text-link" to={root + "?tab=Games"}>
              View games
            </Link>
            <button
              className="action"
              onClick={() => {
                choose(p ? "Player performance" : "Run summary");
                turn(0);
                open(true);
              }}
            >
              {p ? "Share performance" : "Share recap"}
            </button>
          </div>
          {!p && (
            <>
              <h2>Run highlights</h2>
              {longest > 1 && (
                <p>
                  <b>{longest} straight wins</b> ·{" "}
                  {streaks.map((l) => l.name).join(", ")}
                </p>
              )}
              {closest ? (
                <Link
                  className="text-link"
                  to={root + "/games/" + closest.game.id}
                >
                  Closest scored game · #{closest.game.sequence} ·{" "}
                  {closest.game.score_a}–{closest.game.score_b} ↗
                </Link>
              ) : (
                <p>No final scores recorded.</p>
              )}
              <h2>Standings by wins</h2>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Player</th>
                    <th>W–L</th>
                    <th>Win %</th>
                    <th>Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {board.map((l) => (
                    <tr key={l.id}>
                      <td>{l.rank}</td>
                      <td>
                        <button
                          onClick={() => {
                            select(l.id);
                            document.querySelector(".recap")?.scrollIntoView();
                          }}
                        >
                          {l.name}
                        </button>
                      </td>
                      <td>{recordText(l)}</td>
                      <td>{percent(l)}</td>
                      <td>
                        {Math.abs(l.streak)}
                        {l.streak > 0 ? "W" : "L"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {sharing && (
            <Sheet
              className="recap-share"
              ref={dialog}
              aria-label="Share recap"
              onClose={() => open(false)}
            >
              <div className="row">
                <h2>Share recap</h2>
                <button onClick={() => dialog.current?.close()}>Close</button>
              </div>
              <select
                aria-label="Graphic"
                value={format}
                onChange={(e) => {
                  turn(0);
                  choose(e.target.value as Format);
                }}
              >
                <option>Run summary</option>
                <option>Top five</option>
                {p && <option>Player performance</option>}
              </select>
              {pages > 1 && (
                <div className="row">
                  <button disabled={!page} onClick={() => turn(page - 1)}>
                    Previous
                  </button>{" "}
                  <span aria-live="polite">
                    {page + 1} / {pages}
                  </span>
                  <button
                    disabled={page + 1 >= pages}
                    onClick={() => turn(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
              <p>Check names and location before sharing.</p>
              {ready && (
                <Preview
                  key={JSON.stringify([
                    event.title,
                    event.location,
                    event.starts_at,
                    format,
                    player,
                    page,
                    play.games.map((g) => [g.id, g.version, g.archived_at]),
                    board.map((l) => [l.id, l.name, l.w, l.l]),
                  ])}
                  event={event}
                  summary={summary}
                  format={format}
                  player={player}
                  page={page}
                />
              )}
            </Sheet>
          )}
        </>
      ) : (
        <>
          <h2>No games recorded</h2>
          <p>
            Add a missed game or restore an archived result to see this run’s
            recap.
          </p>
        </>
      )}
    </div>
  );
}
