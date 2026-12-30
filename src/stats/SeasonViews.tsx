import { SectionTabs } from "../Precision";
import { useTabValue } from "../Navigation";
import { useMemo, useState } from "react";

import { leaders, type League, type Line } from "./analytics";
import { combinations, rivalries, monthly } from "./season";
import { pct, sample, Overview } from "./Display";
import { useCompare } from "./PairSummary";

type Props = {
  league: League;
  minimum: number;
};
type Pair = [string, string];
function DuoMatrix({
  league,
  choose,
  minimum,
}: {
  league: League;
  choose: (p: Pair) => void;
  minimum: number;
}) {
  const [query, find] = useTabValue("matrix.search", "");
  const names = league.lines
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));
  const rows = names.filter((p) =>
    p.name.toLowerCase().includes(query.toLowerCase()),
  );
  const map = new Map(league.duos.map((d) => [d.ids.join(":"), d]));
  const [offset, page] = useTabValue("matrix.page", 0);
  const start = offset < names.length ? offset : 0;
  const cols = names.slice(start, start + 12);
  return (
    <>
      <h2>Duo matrix</h2>
      <p>Win rate together · * under {minimum} games</p>
      <input
        type="search"
        placeholder="Find a row"
        aria-label="Find a row"
        value={query}
        onChange={(e) => find(e.target.value)}
      />
      {names.length > 12 && (
        <div className="row">
          <button disabled={!start} onClick={() => page(start - 12)}>
            Previous columns
          </button>
          <button
            disabled={start + 12 >= names.length}
            onClick={() => page(start + 12)}
          >
            Next columns
          </button>
        </div>
      )}
      <div
        className="stat-scroll"
        role="region"
        tabIndex={0}
        aria-label="Duo matrix"
      >
        <table>
          <thead>
            <tr>
              <th>Player</th>
              {cols.map((c) => (
                <th key={c.id}>{c.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.name}</th>
                {cols.map((c) => {
                  const duo = map.get([c.id, r.id].sort().join(":"));
                  return (
                    <td key={c.id}>
                      {duo ? (
                        <button
                          className="matrix-cell"
                          style={{
                            background:
                              "color-mix(in srgb,var(--action) " +
                              Math.round(35 * duo.rate!) +
                              "%,var(--bg))",
                          }}
                          aria-label={
                            r.name + " with " + c.name + " " + sample(duo)
                          }
                          onClick={() => choose([r.id, c.id])}
                        >
                          {pct(duo.rate)}
                          {duo.gp < minimum ? "*" : ""}
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
function Chemistry({
  league,
  minimum,
  choose,
}: {
  league: League;
  minimum: number;
  choose: (p: Pair) => void;
}) {
  const [size, set] = useTabValue("chemistry.size", 2),
    [matrix, toggle] = useTabValue("matrix.visible", false),
    [limit, more] = useState(20);
  const groups = useMemo(
    () =>
      combinations(league, size)
        ?.slice()
        .sort(
          (a, b) =>
            b.w - a.w ||
            b.gp - a.gp ||
            a.ids.join().localeCompare(b.ids.join()),
        ),
    [league, size],
  );
  const best = leaders(groups ?? [], (g) => (g.gp >= minimum ? g.rate : null));
  return (
    <>
      <SectionTabs className="season-tabs">
        {["Duos", "Trios", "4s", "5s"].map((name, i) => (
          <button
            key={name}
            aria-pressed={size === i + 2}
            onClick={() => {
              set(i + 2);
              toggle(false);
              more(20);
            }}
          >
            {name}
          </button>
        ))}
      </SectionTabs>
      {size === 2 && (
        <button className="matrix-toggle" onClick={() => toggle(!matrix)}>
          {matrix ? "Back to duos" : "View matrix →"}
        </button>
      )}
      {matrix ? (
        <DuoMatrix league={league} choose={choose} minimum={minimum} />
      ) : !groups ? (
        <p role="status">
          Too many combinations. Narrow the range or filter by format.
        </p>
      ) : !groups.length ? (
        <p>No matching lineups.</p>
      ) : (
        <>
          <h2>Best win rate</h2>
          <small>{minimum}+ shared games · includes larger lineups</small>
          {best.length ? (
            best.slice(0, limit).map((g) => (
              <div className="season-feature" key={g.ids.join()}>
                <strong>{g.ids.map(league.label).join(" + ")}</strong>
                <div className="season-number">{pct(g.rate)}</div>
                {g.w} W · {g.l} L · {g.gp} GP
              </div>
            ))
          ) : (
            <p>No qualifying group yet.</p>
          )}
          {best.length > limit && (
            <p>{best.length} tied groups. Show more below.</p>
          )}
          <h2>Most wins</h2>
          {groups.slice(0, limit).map((g) => {
            const label = g.ids.map(league.label).join(" + ");
            const detail = (
              <>
                <span>
                  {label}
                  <small>
                    {g.gp} games · {pct(g.rate)}
                    {g.gp < minimum ? " · Small sample" : ""}
                  </small>
                </span>
                <b>
                  {g.w}–{g.l}
                </b>
              </>
            );
            return size === 2 ? (
              <button
                className="comparison-record"
                key={g.ids.join()}
                onClick={() => choose([g.ids[0], g.ids[1]])}
              >
                {detail}
              </button>
            ) : (
              <div className="comparison-record" key={g.ids.join()}>
                {detail}
              </div>
            );
          })}
          {groups.length > limit && (
            <button onClick={() => more(limit + 20)}>Show more groups</button>
          )}
        </>
      )}
    </>
  );
}
function Rivalries({
  league,
  minimum,
  choose,
}: {
  league: League;
  minimum: number;
  choose: (p: Pair) => void;
}) {
  const list = useMemo(() => rivalries(league), [league]);
  const [limit, more] = useState(20);
  const closest = leaders(list, (r) => (r.gp >= minimum ? -r.distance : null));
  return (
    <>
      <h2>Closest matchup</h2>
      <small>Nearest 50% · {minimum}+ meetings</small>
      {closest.length ? (
        closest.slice(0, limit).map((g) => (
          <button
            className="season-feature"
            key={g.ids.join()}
            onClick={() => choose([g.ids[0], g.ids[1]])}
          >
            <strong>{g.ids.map(league.label).join(" vs ")}</strong>
            <span className="season-number">
              {g.w} – {g.l}
            </span>
            {g.gp} meetings
          </button>
        ))
      ) : (
        <p>No qualifying rivalry yet.</p>
      )}
      {closest.length > limit && (
        <p>{closest.length} tied rivalries. Show more below.</p>
      )}
      <h2>Most meetings</h2>
      {list.slice(0, limit).map((g) => (
        <button
          className="comparison-record"
          key={g.ids.join()}
          onClick={() => choose([g.ids[0], g.ids[1]])}
        >
          <span>
            {g.ids.map(league.label).join(" vs ")}
            <small>
              {g.gp} meetings{g.gp < minimum ? " · Small sample" : ""}
            </small>
          </span>
          <b>
            {g.w}–{g.l}
          </b>
        </button>
      ))}
      {list.length > limit && (
        <button onClick={() => more(limit + 20)}>Show more rivalries</button>
      )}
    </>
  );
}
function Trends({ a, b }: { a: Line; b?: Line }) {
  const lines = b ? [a, b] : [a];
  const data = lines.map(monthly);
  const months = [...new Set(data.flatMap((m) => [...m.keys()]))].sort();
  const x = (i: number) =>
    months.length === 1 ? 150 : 10 + (280 * i) / (months.length - 1);
  return (
    <>
      <h2>Win rate</h2>
      <div className="row">
        {lines.map((l, i) => (
          <b key={l.id} style={{ color: i ? "var(--stat)" : "var(--action)" }}>
            {l.name} · {pct(l.rate)}
          </b>
        ))}
      </div>
      <svg
        viewBox="0 0 300 148"
        role="img"
        aria-label="Cumulative win rate at each active month, zero to one hundred percent"
      >
        {[0, 1, 2].map((n) => (
          <line
            key={n}
            x1="10"
            x2="290"
            y1={10 + n * 64}
            y2={10 + n * 64}
            stroke="var(--divider)"
          />
        ))}
        {data.map((points, k) => {
          const coords = months.flatMap((m, i) =>
            points.has(m) ? [[x(i), 138 - 128 * points.get(m)!.rate]] : [],
          );
          return (
            <g key={k} fill={k ? "var(--stat)" : "var(--action)"}>
              <polyline
                points={coords.map((c) => c.join(",")).join(" ")}
                stroke={k ? "var(--stat)" : "var(--action)"}
                strokeDasharray={k ? "5 3" : undefined}
                strokeWidth="2"
                fill="none"
              />
              {coords.map(([cx, cy]) => (
                <circle key={cx} cx={cx} cy={cy} r={k ? 2.5 : 4} />
              ))}
            </g>
          );
        })}
      </svg>
      <div className="row">
        <small>{months[0]}</small>
        <small>{months.at(-1)}</small>
      </div>
      <p>Cumulative · 0–100% · active months only</p>
      <details>
        <summary>Monthly values</summary>
        {months.map((m) => (
          <div key={m}>
            <b>{m}</b>
            {data.map((points, i) => {
              const p = points.get(m);
              return (
                <p key={i}>
                  {lines[i].name} · {p ? sample({ ...p, l: p.gp - p.w }) : "—"}
                </p>
              );
            })}
          </div>
        ))}
      </details>
      <h2>Last 10 games</h2>
      {lines.map((l) => (
        <div key={l.id} className="comparison-record">
          {l.name}
          <b>{sample(l.recent)}</b>
        </div>
      ))}
    </>
  );
}
export function SeasonView({ tab, ...props }: Props & { tab: string }) {
  const { league, minimum } = props;
  const names = league.lines
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));
  const [ids, set] = useState<Pair>(["", ""]);
  const open = useCompare();
  function choose(pair: Pair) {
    open(pair, tab, tab === "Chemistry" ? "Together" : "Against");
  }
  const a = names.find((l) => l.id === ids[0]) ?? names[0];
  const b =
    names.find((l) => l.id === ids[1] && l.id !== a.id) ??
    names.find((l) => l.id !== a.id);
  if (ids.some((id) => id && !names.some((line) => line.id === id)))
    return (
      <div role="status">
        <p>
          A selected player has no results in this range. Adjust the filters or
          choose a new pair.
        </p>
        <button
          onClick={() => {
            set(["", ""]);
          }}
        >
          Clear selection
        </button>
      </div>
    );
  if (tab === "Records")
    return (
      <>
        <h2>Run records</h2>
        {(["w", "gp", "best", "ev"] as const).map((metric, i) => (
          <div key={metric}>
            <h3>
              {
                ["Most wins", "Most games", "Longest win streak", "Most runs"][
                  i
                ]
              }
            </h3>
            {leaders(names, (l) => l[metric]).map((l) => (
              <div className="comparison-record" key={l.id}>
                {l.name}
                <b>{l[metric]}</b>
              </div>
            ))}
          </div>
        ))}
        <Overview league={league} pair={minimum} />
      </>
    );
  return (
    <>
      {tab === "Trends" ? (
        <>
          <div className="time">
            {[a, b].map(
              (line, i) =>
                line && (
                  <select
                    key={i}
                    aria-label={"Player " + (i + 1)}
                    value={line.id}
                    onChange={(e) =>
                      set(
                        i
                          ? [a.id, e.target.value]
                          : [e.target.value, b?.id ?? ""],
                      )
                    }
                  >
                    {names.map((l) => (
                      <option
                        key={l.id}
                        value={l.id}
                        disabled={l.id === (i ? a : b)?.id}
                      >
                        {l.name}
                      </option>
                    ))}
                  </select>
                ),
            )}
          </div>
          <Trends a={a} b={b} />
        </>
      ) : (
        <>
          {tab === "Chemistry" ? (
            <Chemistry league={league} minimum={minimum} choose={choose} />
          ) : (
            <Rivalries league={league} minimum={minimum} choose={choose} />
          )}
          {b && (
            <button className="action" onClick={() => choose([a.id, b.id])}>
              Compare players →
            </button>
          )}
        </>
      )}
    </>
  );
}
