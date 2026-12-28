import { useLayoutEffect, useRef, useState, type TouchEvent } from "react";
import { Link } from "react-router";
import { PlayerForm } from "../Players";
import type { Screen } from "../useRuns";
import { local } from "../domain";
import { leaders, relationships, type League, type Line } from "./analytics";
import { BoardHeader, Metrics, pct, sample, signed, useOrder } from "./Display";

const pairFields = { gp: "GP", w: "W", l: "L", rate: "WIN%" };
function Splits({
  line,
  league,
  pair,
  opponents = false,
}: {
  line: Line;
  league: League;
  pair: number;
  opponents?: boolean;
}) {
  const rows = relationships(line, opponents);
  const order = useOrder<keyof typeof pairFields>("gp");
  const title = opponents ? "Opponents" : "Teammates";
  const records = (
    label: string,
    metric: (p: (typeof rows)[number]) => number | null,
  ) => {
    const list = leaders(rows, metric);
    return (
      <div className="item">
        <h3>{label}</h3>
        {!list.length
          ? "No qualifying pair yet."
          : list.map((p) => (
              <p key={p.id}>
                {league.label(p.id)} · {sample(p)}
                {p.gp < pair ? " · Small sample" : ""}
              </p>
            ))}
      </div>
    );
  };
  return (
    <section>
      <h2>{title}</h2>
      {!rows.length ? (
        <p>No {title.toLowerCase()} in this range.</p>
      ) : (
        <>
          <p>
            From {line.name}’s side · minimum {pair} meetings for rate leaders.
          </p>
          {opponents ? (
            <>
              {records("Most wins against this player", (p) => p.l || null)}
              {records("Toughest · lowest win rate", (p) =>
                p.gp >= pair ? -p.rate! : null,
              )}
              {records("Most favorable · highest win rate", (p) =>
                p.gp >= pair ? p.rate : null,
              )}
            </>
          ) : (
            <>
              {records("Most wins together", (p) => p.w || null)}
              {records("Highest win rate together", (p) =>
                p.gp >= pair ? p.rate : null,
              )}
              <p className="item">
                Without includes games against this teammate. Δ is the
                difference in percentage points (pp). These records describe
                past lineups. Opponents, other teammates and small samples can
                change the result. They do not establish skill or cause.
              </p>
            </>
          )}
          <div
            className="stat-scroll"
            role="region"
            aria-label={title}
            tabIndex={0}
          >
            <table>
              <BoardHeader
                names={pairFields}
                {...order}
                extra={opponents ? [] : ["Without · W–L, WIN% (GP)", "Δ pp"]}
              />
              <tbody>
                {rows
                  .sort(
                    (a, b) =>
                      (a[order.sort]! - b[order.sort]!) *
                        (order.desc ? -1 : 1) ||
                      b.gp - a.gp ||
                      a.id.localeCompare(b.id),
                  )
                  .map((p) => (
                    <tr key={p.id}>
                      <th scope="row">
                        {league.label(p.id)}
                        {(p.gp < pair ||
                          (!opponents && p.without.gp < pair)) && (
                          <small>Small sample</small>
                        )}
                      </th>
                      <td>{p.gp}</td>
                      <td>{p.w}</td>
                      <td>{p.l}</td>
                      <td>{pct(p.rate)}</td>
                      {!opponents && (
                        <>
                          <td>{sample(p.without)}</td>
                          <td>{signed(p.delta)}</td>
                        </>
                      )}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
function Trend({ line }: { line: Line }) {
  const [limit, more] = useState(30);
  const points = line.trend.map((v, i) => [
    line.gp === 1 ? 150 : 5 + (290 * i) / (line.gp - 1),
    95 - 90 * v,
  ]);
  return (
    <section>
      <h2>Recent form</h2>
      <p>Last {line.recent.gp} · oldest first</p>
      <p className="form-strip">
        {line.history.slice(-10).map((h) => (
          <b key={h.game.id}>{h.win ? "W" : "L"}</b>
        ))}
      </p>
      <h3>Cumulative win rate · {pct(line.rate)}</h3>
      <svg
        viewBox="0 0 300 100"
        role="img"
        aria-label={
          "Win rate from " +
          pct(line.trend[0]) +
          " to " +
          pct(line.rate) +
          " across " +
          line.gp +
          " games"
        }
      >
        {[5, 50, 95].map((y) => (
          <line key={y} x1="5" x2="295" y1={y} y2={y} stroke="var(--line)" />
        ))}
        <polyline
          points={points.map((p) => p.join(",")).join(" ")}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="3"
        />
        <circle
          cx={points.at(-1)![0]}
          cy={points.at(-1)![1]}
          r="4"
          fill="var(--accent)"
        />
      </svg>
      <p>Game 1 → {line.gp} · scale 0–100%</p>
      <details>
        <summary>Trend values</summary>
        {line.trend.slice(0, limit).map((rate, i) => {
          const w = Math.round(rate * (i + 1));
          return (
            <p key={i}>
              {local(line.history[i].event.starts_at).slice(0, 10)} · {i + 1} GP
              · {w}–{i + 1 - w} · {pct(rate)}
            </p>
          );
        })}
        {limit < line.gp && (
          <button onClick={() => more((n) => n + 100)}>
            More trend values
          </button>
        )}
      </details>
    </section>
  );
}
type Props = Screen & {
  line?: Line;
  id: string;
  qualified?: boolean;
  place?: number | null;
  metric: string;
  league: League;
  range: string;
  pair: number;
  order: string[];
  change: (id: string) => void;
  close: () => void;
};
export function Profile({
  data,
  save,
  id,
  line,
  qualified,
  place,
  metric,
  league,
  range,
  pair,
  order,
  change,
  close,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const touch = useRef<[number, number] | null>(null);
  const [historyLimit, moreGames] = useState(25);
  const [editing, edit] = useState(false);
  const at = order.indexOf(id);
  const player = data.players.find((p) => p.id === id);
  const biggest = line
    ? leaders(line.history, (h) => (h.win ? h.margin : null))
    : [];
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    ref.current!.scrollTop = 0;
    touch.current = null;
    moreGames(25);
    edit(false);
  }, [id]);
  function move(step: number) {
    if (!editing && at >= 0 && order[at + step]) change(order[at + step]);
  }
  function begin(e: TouchEvent) {
    const p = e.touches[0];
    touch.current =
      e.touches.length === 1 &&
      p.clientX > 24 &&
      p.clientX < window.innerWidth - 24 &&
      !(e.target as Element).closest(
        "button,a,svg,summary,input,.stat-scroll,form",
      )
        ? [p.clientX, p.clientY]
        : null;
  }
  return (
    <dialog
      ref={ref}
      className="player-card"
      aria-labelledby="profile-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (
          editing ||
          (e.target as Element).closest("input,.stat-scroll,select")
        )
          return;
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}
      onTouchStart={begin}
      onTouchCancel={() => (touch.current = null)}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        if (!start || e.touches.length) return;
        const p = e.changedTouches[0],
          dx = p.clientX - start[0],
          dy = p.clientY - start[1];
        if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(dy))
          move(dx < 0 ? 1 : -1);
      }}
    >
      <div className="profile-head">
        <div className="row">
          <button disabled={editing || at <= 0} onClick={() => move(-1)}>
            Previous
          </button>
          <button
            disabled={editing || at < 0 || at === order.length - 1}
            onClick={() => move(1)}
          >
            Next
          </button>
          <button onClick={close}>Close</button>
        </div>
        <h2 id="profile-title" aria-live="polite">
          {line?.name ?? player?.display_name ?? "Player"}{" "}
          {at >= 0 && (
            <small>
              · {at + 1} of {order.length}
            </small>
          )}
        </h2>
      </div>
      {!line ? (
        <p>
          No results for this player in the current range. The data may have
          changed.
        </p>
      ) : (
        <>
          <p>
            {range} · {place ? metric + " rank " + place : "Unranked"}
            {!qualified ? " · Provisional" : ""}
            {line.person.roster_type === "guest" ? " · Guest" : ""}
          </p>
          {player &&
            (editing ? (
              <PlayerForm
                player={player}
                data={data}
                save={save}
                close={() => edit(false)}
              />
            ) : (
              <button onClick={() => edit(true)}>Edit player</button>
            ))}
          <Metrics line={line} />
          <small>
            Team differential uses {line.scored} scored games. It measures team
            margins, not personal scoring.
          </small>
          <Trend key={id} line={line} />
          <section>
            <h2>Personal records</h2>
            <p>Longest win streak · {line.best}</p>
            <p>
              Unique teammates ·{" "}
              {new Set(line.history.flatMap((h) => h.mates)).size}
            </p>
            {leaders([...line.events], (entry) => entry[1]).map(
              ([eventId, w]) => (
                <Link
                  key={eventId}
                  className="text-link"
                  to={"/runs/" + eventId}
                >
                  Most wins in one event · {w} ·{" "}
                  {league.events.get(eventId)?.title}
                </Link>
              ),
            )}
            <h3>Largest scored win</h3>
            {!biggest.length
              ? "—"
              : biggest.map((h) => (
                  <Link
                    key={h.game.id}
                    className="text-link"
                    to={"/runs/" + h.event.id + "/games/" + h.game.id}
                  >
                    {h.event.title} · Game {h.game.sequence} (+{h.margin})
                  </Link>
                ))}
          </section>
          <Splits line={line} league={league} pair={pair} />
          <Splits line={line} league={league} pair={pair} opponents />
          <section>
            <h2>Game history</h2>
            {line.history
              .slice(-historyLimit)
              .reverse()
              .map((h) => (
                <article key={h.game.id} className="item">
                  <Link
                    className="text-link"
                    to={"/runs/" + h.event.id + "/games/" + h.game.id}
                  >
                    {local(h.event.starts_at).slice(0, 10)} · {h.event.title} ·
                    Game {h.game.sequence}
                  </Link>
                  <h3>
                    {h.win ? "Win" : "Loss"} · Side {h.side} · A{" "}
                    {h.game.score_a ?? "—"} – {h.game.score_b ?? "—"} B
                  </h3>
                  <p>With · {h.mates.map(league.label).join(", ") || "—"}</p>
                  <p>Against · {h.against.map(league.label).join(", ")}</p>
                </article>
              ))}
            {line.gp > historyLimit && (
              <button onClick={() => moreGames((n) => n + 25)}>
                Older games
              </button>
            )}
          </section>
        </>
      )}
    </dialog>
  );
}
