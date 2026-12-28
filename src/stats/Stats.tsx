import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import type { Screen } from "../useRuns";
import { useTabValue } from "../Navigation";
import { today } from "../domain";
import { readStats } from "../data";
import {
  analyze,
  bounds,
  columns,
  periods,
  provisionalGames,
  defaultMeetings,
  rank,
  type Period,
  type Metric,
  type League,
} from "./analytics";
import { BoardHeader, Overview, cell, titles } from "./Display";
import { Profile } from "./Profile";
import "./stats.css";

function useStats(
  data: Screen["data"],
  period: Period,
  start: string,
  end: string,
) {
  const [attempt, retry] = useState(0);
  const key = useMemo(
    () => ({ data, period, start, end, attempt }),
    [data, period, start, end, attempt],
  );
  const [result, set] = useState<{
    key: typeof key;
    league?: League;
    error?: string;
  }>();
  useEffect(() => {
    let current = true;
    async function fetchStats() {
      let range;
      try {
        range = bounds(period, start, end);
      } catch {
        set({
          key,
          error: "Choose valid dates with the end on or after the start.",
        });
        return;
      }
      try {
        const source = await readStats(range);
        if (!current) return;
        if (!source || source.group_id !== data.group_id) {
          set({
            key,
            error: "Access unavailable. Refresh to check membership.",
          });
          return;
        }
        set({ key, league: analyze(source, data.group_id) });
      } catch {
        if (current)
          set({
            key,
            error:
              "Statistics unavailable. Check your connection or refresh access.",
          });
      }
    }
    void fetchStats();
    return () => {
      current = false;
    };
  }, [key, data, period, start, end]);
  return {
    league: result?.key === key ? result.league : undefined,
    error: result?.key === key ? result.error : undefined,
    retry: () => retry((n) => n + 1),
  };
}
function Threshold({
  label,
  value,
  set,
}: {
  label: string;
  value: number;
  set: (v: number) => void;
}) {
  const [text, write] = useState(String(value));
  return (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={1}
        value={text}
        onChange={(e) => {
          const v = e.target.value;
          write(v);
          if (Number.isSafeInteger(+v) && +v > 0) set(+v);
        }}
        onBlur={() => write(String(value))}
      />
    </label>
  );
}
export default function Stats(props: Screen & { blocked: boolean }) {
  const [params] = useSearchParams();
  const [period, select] = useTabValue<Period>(
      "stats.period",
      periods.find((p) => p === params.get("period")) ?? "All Time",
    ),
    [start, from] = useTabValue("stats.from", params.get("from") ?? today()),
    [end, to] = useTabValue("stats.to", params.get("to") ?? today());
  function profileURL(player: string) {
    const query = new URLSearchParams({ player, period });
    if (period === "Custom Range") {
      query.set("from", start);
      query.set("to", end);
    }
    return "?" + query;
  }
  const [minimum, min] = useTabValue("stats.minimum", provisionalGames),
    [pair, shared] = useTabValue("stats.pair", defaultMeetings);
  const [term, search] = useTabValue("stats.term", ""),
    [qualified, filter] = useTabValue("stats.qualified", false);
  const [sort, setSort] = useTabValue<Metric>("stats.sort", "rate");
  const [desc, reverse] = useTabValue("stats.desc", true);
  const order = {
    sort,
    desc,
    change: (metric: Metric) => {
      setSort(metric);
      reverse(metric === sort ? !desc : true);
    },
  };
  const [offset, remember] = useTabValue("stats.scroll", { x: 0, top: 0 });
  useEffect(() => {
    const requested = periods.find((p) => p === params.get("period"));
    if (requested) select(requested);
    if (params.has("from")) from(params.get("from")!);
    if (params.has("to")) to(params.get("to")!);
  }, [params, select, from, to]);
  const { league, error, retry } = useStats(props.data, period, start, end);
  const id = params.get("player");
  const nav = useNavigate(),
    location = useLocation();
  const [frozen, freeze] = useState<string[]>([]);
  const table = useRef<HTMLDivElement>(null);
  const back = useRef<
    | {
        player: string;
        index: number;
        row: HTMLButtonElement;
        x: number;
        y: number;
        top: number;
      }
    | undefined
  >(undefined);
  const sorted = useMemo(
    () => rank(league?.lines ?? [], order.sort, order.desc, minimum),
    [league, order.sort, order.desc, minimum],
  );
  const visible = sorted.filter(
    (r) =>
      (!qualified || r.qualified) &&
      r.line.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  const ids = visible.map((r) => r.line.id);
  function open(player: string, row: HTMLButtonElement) {
    back.current = {
      player,
      index: ids.indexOf(player),
      row,
      x: table.current!.scrollLeft,
      y: window.scrollY,
      top: table.current!.scrollTop,
    };
    freeze(ids);
    nav(profileURL(player), { state: { fromBoard: true } });
  }
  function close() {
    if (location.state?.fromBoard) nav(-1);
    else nav("/stats", { replace: true });
  }
  useLayoutEffect(() => {
    if (id || !league) return;
    const stored = back.current;
    if (!stored) {
      if (table.current) {
        table.current.scrollLeft = offset.x;
        table.current.scrollTop = offset.top;
      }
      return;
    }
    back.current = undefined;
    const el = table.current;
    if (el) {
      el.scrollLeft = stored.x;
      el.scrollTop = stored.top;
    }
    const buttons = el?.querySelectorAll<HTMLButtonElement>("tbody button");
    const row = stored.row.isConnected
      ? stored.row
      : buttons?.[
          ids.includes(stored.player)
            ? ids.indexOf(stored.player)
            : Math.min(ids.length - 1, stored.index)
        ];
    row?.focus({ preventScroll: true });
    window.scrollTo(0, stored.y);
  }, [id, league]);
  useEffect(() => {
    if (error && id) {
      freeze([]);
      nav("/stats", { replace: true });
    }
  }, [error, id, nav]);
  const current = sorted.find((p) => p.line.id === id);
  return (
    <>
      <div className="row">
        <h1 className="app-page-title">Stats</h1>
        <Link className="text-link" to="/players">
          Manage players
        </Link>
      </div>
      <label>
        Date range
        <select
          value={period}
          onChange={(e) => select(e.target.value as Period)}
        >
          {periods.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      {period === "Custom Range" && (
        <div className="time">
          <label>
            From
            <input
              type="date"
              value={start}
              onChange={(e) => from(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={end}
              onChange={(e) => to(e.target.value)}
            />
          </label>
        </div>
      )}
      <small>
        Toronto time ·{" "}
        {period === "Custom Range" ? start + " – " + end : period}
      </small>
      {error ? (
        <p role="alert">
          {error} <button onClick={retry}>Retry</button>
        </p>
      ) : !league ? (
        <p role="status">Loading statistics…</p>
      ) : (
        <>
          <Overview league={league} pair={pair} />
          {league.games.length === 0 ? (
            <p>
              {period === "All Time"
                ? "No games recorded"
                : "No games in this range."}
            </p>
          ) : (
            <section>
              <h2>Leaderboard</h2>
              <label>
                Find a player
                <input
                  type="search"
                  value={term}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <div className="row">
                <button aria-pressed={!qualified} onClick={() => filter(false)}>
                  All players
                </button>
                <button aria-pressed={qualified} onClick={() => filter(true)}>
                  Qualified ({minimum}+)
                </button>
              </div>
              <details>
                <summary>Minimums and column guide</summary>
                <div className="time">
                  <Threshold
                    label="Individual games"
                    value={minimum}
                    set={min}
                  />
                  <Threshold label="Shared games" value={pair} set={shared} />
                </div>
                <p>
                  Provisional marks fewer than {minimum} games. Only qualified
                  players receive a WIN% rank. All players can be sorted.
                </p>
                {Object.entries(columns).map(([k, v]) => (
                  <p key={k}>
                    {v} · {titles[k as Metric]}
                  </p>
                ))}
                <p>
                  DIFF measures the team margin, not individual points.
                  Parentheses show scored games.
                </p>
              </details>
              {!sorted.some((p) => p.qualified) && (
                <p>No qualified leaders yet.</p>
              )}
              {!visible.length ? (
                <p>
                  {term
                    ? "No matching players."
                    : "No players meet the minimum."}
                </p>
              ) : (
                <>
                  <small>
                    Scroll across for more stats. Tap a name for details.
                  </small>
                  <div
                    className="stat-scroll"
                    ref={table}
                    onScroll={(e) =>
                      remember({
                        x: e.currentTarget.scrollLeft,
                        top: e.currentTarget.scrollTop,
                      })
                    }
                    tabIndex={0}
                    role="region"
                    aria-label="Player statistics"
                  >
                    <table>
                      <BoardHeader {...order} names={columns} labels={titles} />
                      <tbody>
                        {visible.map(({ line, place, qualified: q }) => (
                          <tr key={line.id}>
                            <th scope="row">
                              <button
                                aria-label={"Profile for " + line.name}
                                onClick={(e) => open(line.id, e.currentTarget)}
                              >
                                {place !== null ? "#" + place + " " : ""}
                                {line.name}
                              </button>
                              {!q && <small>Provisional</small>}
                            </th>
                            {(Object.keys(columns) as Metric[]).map((k) => (
                              <td key={k}>{cell(line, k)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}
          {id && !props.blocked && (
            <Profile
              {...props}
              id={id}
              line={current?.line}
              place={current?.place}
              qualified={current?.qualified}
              metric={columns[order.sort]}
              league={league}
              pair={pair}
              range={period === "Custom Range" ? start + " – " + end : period}
              order={frozen.includes(id) ? frozen : ids}
              close={close}
              change={(p) => {
                if (!frozen.includes(id)) freeze(ids);
                nav(profileURL(p), { replace: true, state: location.state });
              }}
            />
          )}
        </>
      )}
    </>
  );
}

export function DirectoryProfile({
  id,
  ids,
  ...props
}: Screen & { id: string; ids: string[] }) {
  const nav = useNavigate(),
    location = useLocation();
  const { league, error, retry } = useStats(props.data, "All Time", "", "");
  const [minimum] = useTabValue("stats.minimum", provisionalGames);
  const [pair] = useTabValue("stats.pair", defaultMeetings);
  const current =
    league &&
    rank(league.lines, "rate", true, minimum).find(
      (entry) => entry.line.id === id,
    );
  function close() {
    if (location.state?.fromDirectory) nav(-1);
    else nav("/players", { replace: true });
  }
  if (!league)
    return (
      <div role="status">
        {error ?? "Loading profile…"}
        {error && <button onClick={retry}>Retry</button>}
        <button onClick={close}>Close</button>
      </div>
    );
  return (
    <Profile
      {...props}
      id={id}
      league={league}
      range="All Time"
      pair={pair}
      line={current?.line}
      place={current?.place}
      qualified={current?.qualified}
      metric={columns.rate}
      order={ids}
      close={close}
      change={(next) =>
        nav("/players/" + next, { replace: true, state: location.state })
      }
    />
  );
}
