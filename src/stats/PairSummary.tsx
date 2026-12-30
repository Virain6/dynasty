import { SectionTabs } from "../Precision";
import { useState, useLayoutEffect, useRef, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { local } from "../domain";
import {
  emptyLine,
  type Line,
  type League,
  type Appearance,
} from "./analytics";
import { pct, sample, signed } from "./Display";
import { comparePair } from "./playerFacts";
import { useTabValue } from "../Navigation";
import { useStats } from "./useStats";
import type { Screen } from "../useRuns";
import { scoped, commonMates } from "./season";
import "./season.css";

export function GameList({
  games,
  label = "Shared games",
  names,
}: {
  games: Appearance[];
  label?: string;
  names?: string[];
}) {
  const [limit, more] = useState(20);
  if (!games.length) return null;
  return (
    <details className="meeting-log">
      <summary>
        {label} ({games.length})
      </summary>
      {games
        .slice(-limit)
        .reverse()
        .map((h) => {
          const g = h.game;
          return (
            <Link key={g.id} to={"/runs/" + h.event.id + "/games/" + g.id}>
              <span>
                {local(h.event.starts_at).slice(0, 10)} · Game {g.sequence}
                <small>{h.event.title}</small>
              </span>
              <b>
                {names ? names[h.win ? 0 : 1] + " won" : h.win ? "Win" : "Loss"}
                <small>
                  {g.score_a === null
                    ? "No score"
                    : h.side === "A"
                      ? g.score_a + "–" + g.score_b
                      : g.score_b + "–" + g.score_a}
                </small>
              </b>
            </Link>
          );
        })}
      {limit < games.length && (
        <button onClick={() => more(limit + 20)}>Older results</button>
      )}
    </details>
  );
}

type Pair = [string, string];
type Request = { ids: Pair; origin: string; initial: string };
type Props = {
  data: Screen["data"];
  league: League;
  range: string;
  minimum: number;
  individual: number;
  venue?: string;
  size?: string;
};

export function useCompare() {
  const nav = useNavigate(),
    loc = useLocation();
  return (ids: Pair, origin: string, initial = "Individual") =>
    nav(loc.pathname + loc.search, {
      state: { ...loc.state, comparison: { ids, origin, initial } },
    });
}

export function Comparison(props: Props) {
  const loc = useLocation();
  const request: Request | undefined = loc.state?.comparison;
  return (
    request && (
      <ComparisonDialog
        key={loc.key}
        memory={"comparison." + loc.key}
        {...props}
        {...request}
      />
    )
  );
}

function ComparisonDialog({
  ids,
  origin,
  initial,
  memory,
  league: source,
  range,
  minimum,
  individual,
  data,
  venue = "",
  size = "",
}: Props & Request & { memory: string }) {
  const nav = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
  const [pair, choose] = useTabValue(memory + ".pair", ids);
  const [mode, select] = useTabValue(memory + ".mode", initial);
  const [year, season] = useTabValue(memory + ".year", range);
  const [draft, edit] = useState<Pair | null>(null);
  const [position] = useTabValue(memory + ".position", { top: 0, open: false });
  const years = [
    ...new Set(
      data.events.map((e) => local(e.starts_at).slice(0, 4) + " Season"),
    ),
  ]
    .sort()
    .reverse();
  const all = year === "All Time";
  const y = year.slice(0, 4);
  const result = useStats(
    data,
    all ? "All Time" : "Custom Range",
    y + "-01-01",
    y + "-12-31",
    year !== range,
  );
  const league = useMemo(
    () =>
      year === range
        ? source
        : result.league && scoped(result.league, data.events, venue, size),
    [year, range, source, result.league, data.events, venue, size],
  );
  const players = source.players
    .slice()
    .sort((a, b) => source.label(a.id).localeCompare(source.label(b.id)));
  const name = (id: string) =>
    players.some((p) => p.id === id) ? source.label(id) : "Unavailable";
  function line(id: string) {
    const player = league?.players.find((p) => p.id === id);
    return player && league
      ? (league.lines.find((l) => l.id === id) ??
          emptyLine(player, league.label(id)))
      : undefined;
  }
  const a = line(pair[0]),
    b = line(pair[1]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    const el = ref.current!;
    if (!league) return;
    const log = el.querySelector("details");
    if (log && position.open) log.open = true;
    el.scrollTop = position.top;
    const save = () => {
      position.top = el.scrollTop;
      position.open = !!el.querySelector("details")?.open;
    };
    el.addEventListener("scroll", save);
    el.addEventListener("click", save, true);
    return () => {
      el.removeEventListener("scroll", save);
      el.removeEventListener("click", save, true);
    };
  }, [league, position]);
  return (
    <dialog
      className="duel"
      ref={ref}
      aria-label="Compare players"
      onCancel={(e) => {
        e.preventDefault();
        if (draft) edit(null);
        else nav(-1);
      }}
    >
      <div className="pair-summary compare-view">
        <div className="compare-banner">
          <div className="row">
            <button onClick={() => nav(-1)}>‹ {origin}</button>
            <select
              aria-label="Comparison period"
              value={year}
              onChange={(e) => season(e.target.value)}
            >
              {[...new Set([range, "All Time", ...years])].map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </div>
          <h2>
            <span>{name(pair[0])}</span>
            <small>vs</small>
            <span>{name(pair[1])}</span>
          </h2>
          <button
            className="change-pair"
            aria-expanded={!!draft}
            onClick={() => edit(draft ? null : pair)}
          >
            Change players ⇄
          </button>
        </div>
        {draft && (
          <form
            className="edit-pair"
            onSubmit={(e) => {
              e.preventDefault();
              choose(draft);
              edit(null);
            }}
          >
            {draft.map((id, i) => (
              <label key={i}>
                Player {i + 1}
                <select
                  value={id}
                  onChange={(e) =>
                    edit(
                      i
                        ? [draft[0], e.target.value]
                        : [e.target.value, draft[1]],
                    )
                  }
                >
                  {players.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                      disabled={p.id === draft[1 - i]}
                    >
                      {source.label(p.id)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <div className="row">
              <button type="button" onClick={() => edit(null)}>
                Cancel
              </button>
              <button type="submit">Compare</button>
            </div>
          </form>
        )}
        {(venue || size) && (
          <small>{[venue, size].filter(Boolean).join(" · ")}</small>
        )}
        <SectionTabs className="season-tabs">
          {["Individual", "Together", "Against"].map((t) => (
            <button key={t} aria-pressed={mode === t} onClick={() => select(t)}>
              {t}
            </button>
          ))}
        </SectionTabs>
        {league ? (
          a && b ? (
            <Results
              key={pair.join(":") + year + mode}
              {...{ a, b, mode, league, minimum, individual }}
            />
          ) : (
            <p>Player unavailable.</p>
          )
        ) : result.error ? (
          <p role="alert">
            {result.error}
            <button onClick={result.retry}>Retry</button>
          </p>
        ) : (
          <p role="status">Loading statistics…</p>
        )}
      </div>
    </dialog>
  );
}
function Results({
  a,
  b,
  league,
  mode,
  minimum,
  individual,
}: Pick<Props, "league" | "minimum" | "individual"> & {
  a: Line;
  b: Line;
  mode: string;
}) {
  const { together, against, other, meetings, shared } = comparePair(a, b);
  const mates = commonMates(a, b);
  const last = (games: Appearance[]) =>
    games.slice(-10).filter((h) => h.win).length;
  const recent = mode === "Against" ? meetings : shared;
  const count = Math.min(10, recent.length);
  const marker = (l: Line) =>
    l.gp > 0 && l.gp < individual
      ? "Provisional"
      : l.gp
        ? "Qualified"
        : "No games";
  return (
    <>
      {mode === "Individual" ? (
        <>
          {[
            [pct(a.rate), "Win rate", pct(b.rate)],
            [a.gp, "Games", b.gp],
            [a.w, "Wins", b.w],
            [a.l, "Losses", b.l],
            [
              a.gp ? a.recent.w + "–" + a.recent.l : "—",
              "Last 10",
              b.gp ? b.recent.w + "–" + b.recent.l : "—",
            ],
            [a.gp ? a.best : "—", "Best streak", b.gp ? b.best : "—"],
            [signed(a.diff), "Team margin", signed(b.diff)],
            [a.scored, "Scored games", b.scored],
          ].map(([x, label, y]) => (
            <div className="pair-row" key={label}>
              <b>{x}</b>
              {label}
              <b>{y}</b>
            </div>
          ))}
          <p className="compare-note">
            {a.name} · {marker(a)} / {b.name} · {marker(b)}. Minimum{" "}
            {individual} games. Margin is the average team differential in
            scored games.
          </p>
        </>
      ) : mode === "Together" ? (
        <>
          <h3>Teammate record</h3>
          {together && other ? (
            <>
              <div className="season-number">
                {together.w} W &nbsp; {together.l} L
              </div>
              <p>
                {together.gp} games · {pct(together.rate)}
                {together.gp < minimum && " · Small sample"}
              </p>
              <h3>Win rate without each other</h3>
              {[together, other].map((row, i) => (
                <div key={row.id} className="comparison-record">
                  <strong>{i ? b.name : a.name}</strong>
                  <span>
                    {sample(row.without)}
                    {row.without.gp > 0 && row.without.gp < minimum
                      ? " · Small sample"
                      : ""}
                    <small>
                      With minus without ·{" "}
                      {row.delta === null ? "—" : signed(row.delta) + " pp"}
                    </small>
                  </span>
                </div>
              ))}
              <p className="compare-note">
                Without includes games on opposite sides. Differences are
                descriptive, in percentage points.
              </p>
              <h3>Last {count} together</h3>
              <p>
                {last(shared)} wins · {count - last(shared)} losses
              </p>
              <GameList games={shared} />
            </>
          ) : (
            <p>No shared lineups in this range.</p>
          )}
          <h3>Common teammates</h3>
          <p className="compare-note">
            Games as a teammate of each player, including separate games.
          </p>
          {mates.length ? (
            <>
              <div className="mate-row">
                <b>{a.name}</b>
                <span>Player</span>
                <b>{b.name}</b>
              </div>
              {mates.map((m) => (
                <div className="mate-row" key={m.id}>
                  <b>{m.x}</b>
                  <span>{league.label(m.id)}</span>
                  <b>{m.y}</b>
                </div>
              ))}
            </>
          ) : (
            <p>No common teammates.</p>
          )}
        </>
      ) : (
        <>
          <h3>Head to head</h3>
          {against ? (
            <>
              <div className="pair-row">
                <b>{against.w}</b>Wins<b>{against.l}</b>
              </div>
              <div className="split-bar" aria-hidden>
                <i style={{ width: pct(against.rate) }} />
              </div>
              <div className="pair-row">
                <b>{pct(against.rate)}</b>
                {against.gp} meetings<b>{pct(against.l / against.gp)}</b>
              </div>
              {against.gp < minimum && (
                <p>Small sample · {minimum} meetings to qualify</p>
              )}
              <h3>Last {count} meetings</h3>
              <div className="mate-row">
                <b>
                  {last(meetings)} {a.name}
                </b>
                <span>vs</span>
                <b>
                  {count - last(meetings)} {b.name}
                </b>
              </div>
              <h3>Recent winners</h3>
              {meetings
                .slice(-3)
                .reverse()
                .map((h) => (
                  <Link
                    className="comparison-record"
                    key={h.game.id}
                    to={"/runs/" + h.event.id + "/games/" + h.game.id}
                  >
                    {local(h.event.starts_at).slice(0, 10)} · Game{" "}
                    {h.game.sequence}
                    <b>{h.win ? a.name : b.name}</b>
                  </Link>
                ))}
              <GameList
                games={meetings}
                names={[a.name, b.name]}
                label="All meetings"
              />
            </>
          ) : (
            <p>No opposing games in this range.</p>
          )}
        </>
      )}
    </>
  );
}
