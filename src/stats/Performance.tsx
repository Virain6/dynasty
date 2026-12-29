import { useState } from "react";
import { local } from "../domain";
import { type Line, type League } from "./analytics";
import { matchups } from "./playerFacts";
import { BoardHeader, pct, sample, signed, useOrder } from "./Display";
const pairFields = { gp: "GP", w: "W", l: "L", rate: "WIN%" };
export function Splits({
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
  const { rows, most, highest, lowest, closest } = matchups(
    line,
    opponents,
    pair,
  );
  const order = useOrder<keyof typeof pairFields>("gp");
  const title = opponents ? "Opponents" : "Teammates";
  const records = (label: string, list: typeof rows) => {
    return (
      <div className="item leader-row">
        <h3>{label}</h3>
        {!list.length
          ? "No qualifying result yet."
          : list.map((p) => (
              <p key={p.id}>
                <b>{league.label(p.id)}</b> · {sample(p)}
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
            {line.name}’s record · {pair}+ games for rate leaders
          </p>
          <details>
            <summary>About these highlights</summary>
            <p>
              Most wins counts victories, even below the minimum. Rate
              highlights require at least {pair} games with the same player.
              Ties share the highlight.
            </p>
            {opponents ? (
              <>
                <p>
                  Toughest matchup is your selected player’s lowest win rate.
                  Closest rivalry is the rate nearest 50%.
                </p>
                {records("Highest win rate against", highest)}
              </>
            ) : (
              <p>
                Best chemistry is the highest win rate on the same side. It
                describes past results and does not predict future wins.
              </p>
            )}
          </details>
          {opponents ? (
            <>
              {records("Most wins against", most)}
              {records("Toughest matchup", lowest)}

              {records("Closest rivalry", closest)}
            </>
          ) : (
            <>
              {records("Most wins with", most)}
              {records("Best chemistry", highest)}
              <small>
                Without includes games against this teammate. Δ compares win
                rates in percentage points. These figures describe results, not
                causes.
              </small>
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
export function Trend({ line }: { line: Line }) {
  const [limit, more] = useState(30);
  const [last, choose] = useState(false);
  const history = last ? line.history.slice(-10) : line.history;
  let wins = 0;
  const trend = last
    ? history.map((h, i) => (wins += Number(h.win)) / (i + 1))
    : line.trend;
  const points = trend.map((v, i) => [
    history.length === 1 ? 150 : 5 + (290 * i) / (history.length - 1),
    95 - 90 * v,
  ]);
  return (
    <section>
      <div className="row">
        <h2>Win rate</h2>
        <select
          aria-label="Trend window"
          value={last ? "recent" : "range"}
          onChange={(e) => choose(e.target.value === "recent")}
        >
          <option value="range">Full range</option>
          <option value="recent">Last 10</option>
        </select>
      </div>
      <div className="career">{pct(trend.at(-1)!)}</div>
      <svg
        viewBox="0 0 300 100"
        role="img"
        aria-label={
          "Win rate from " +
          pct(trend[0]) +
          " to " +
          pct(trend.at(-1)!) +
          " across " +
          history.length +
          " games"
        }
      >
        {[5, 50, 95].map((y) => (
          <line key={y} x1="5" x2="295" y1={y} y2={y} stroke="var(--line)" />
        ))}
        <polyline
          points={points.map((p) => p.join(",")).join(" ")}
          fill="none"
          stroke="var(--stat)"
          strokeWidth="3"
        />
        <circle
          cx={points.at(-1)![0]}
          cy={points.at(-1)![1]}
          r="4"
          fill="var(--stat)"
        />
      </svg>
      <p>Cumulative · Game 1 → {history.length} · scale 0–100%</p>
      <details>
        <summary>Trend values</summary>
        {trend.slice(0, limit).map((rate, i) => {
          const w = Math.round(rate * (i + 1));
          return (
            <p key={i}>
              {local(history[i].event.starts_at).slice(0, 10)} · {i + 1} GP ·{" "}
              {w}–{i + 1 - w} · {pct(rate)}
            </p>
          );
        })}
        {limit < history.length && (
          <button onClick={() => more((n) => n + 100)}>
            More trend values
          </button>
        )}
      </details>
    </section>
  );
}
