import { Link } from "react-router";
import { type Line } from "./analytics";
import { sample, pct } from "./Display";
import { comparePair } from "./playerFacts";

export function PairSummary({
  a,
  b,
  minimum,
}: {
  a: Line;
  b: Line;
  minimum: number;
}) {
  const { together, against, other, meetings, shared } = comparePair(a, b);
  return (
    <div className="pair-summary">
      <h2>
        {a.name} <small>vs</small> {b.name}
      </h2>
      {[
        [pct(a.rate), "Win rate", pct(b.rate)],
        [a.gp, "Games", b.gp],
        [a.w, "Wins", b.w],
        [a.l, "Losses", b.l],
        [a.best, "Best win streak", b.best],
      ].map(([x, label, y]) => (
        <div className="pair-row" key={label}>
          <b>{x}</b>
          {label}
          <b>{y}</b>
        </div>
      ))}
      <h3>Together</h3>
      {together && other ? (
        <>
          <p>
            {sample(together)}
            {together.gp < minimum && " · Small sample"}
          </p>
          <p>
            {a.name} without {b.name} · {sample(together.without)}
          </p>
          <p>
            {b.name} without {a.name} · {sample(other.without)}
          </p>
          <small>Without includes games on opposite sides.</small>
        </>
      ) : (
        <p>No shared lineups.</p>
      )}
      <h3>Head to head</h3>
      {against ? (
        <p>
          {a.name} {against.w}–{against.l} {b.name} · {against.gp} meetings
          {against.gp < minimum && " · Small sample"}
        </p>
      ) : (
        <p>No opposing games.</p>
      )}
      {[shared, meetings].map(
        (games, i) =>
          games.length > 0 && (
            <details key={i}>
              <summary>{i ? "Opposing games" : "Shared games"}</summary>
              {games
                .slice()
                .reverse()
                .map((h) => (
                  <Link
                    className="text-link"
                    key={h.game.id}
                    to={"/runs/" + h.event.id + "/games/" + h.game.id}
                  >
                    {h.event.title} · Game {h.game.sequence} ·{" "}
                    {i
                      ? (h.win ? a.name : b.name) + " won"
                      : h.win
                        ? "Win"
                        : "Loss"}
                  </Link>
                ))}
            </details>
          ),
      )}
    </div>
  );
}
