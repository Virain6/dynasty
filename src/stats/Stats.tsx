import { Sheet, SectionTabs } from "../Precision";
import { Comparison } from "./PairSummary";
import { SlidersHorizontal } from "lucide-react";
import { SeasonView } from "./SeasonViews";
import { format, scoped } from "./season";
import "./season.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import type { Screen } from "../useRuns";
import { useTabValue } from "../Navigation";
import { local, today } from "../domain";
import { useStats } from "./useStats";
import {
  columns,
  periods,
  provisionalGames,
  defaultMeetings,
  rank,
  type Period,
  type Metric,
} from "./analytics";
import { BoardHeader, Overview, cell, titles } from "./Display";
import { Profile } from "./Profile";
import "./stats.css";

export default function Stats(props: Screen & { blocked: boolean }) {
  const [params] = useSearchParams();
  const [period, select] = useTabValue<Period>(
      "stats.period",
      periods.find((p) => p === params.get("period")) ?? "This Year",
    ),
    [start, from] = useTabValue("stats.from", params.get("from") ?? today()),
    [end, to] = useTabValue("stats.to", params.get("to") ?? today());
  const [tab, view] = useTabValue("stats.tab", "Standings");
  const [venue, where] = useTabValue("stats.venue", params.get("venue") ?? "");
  const [size, shape] = useTabValue("stats.format", params.get("format") ?? "");
  const year = today().slice(0, 4);
  const years = [
    ...new Set(props.data.events.map((e) => local(e.starts_at).slice(0, 4))),
  ]
    .filter((y) => y !== year)
    .sort()
    .reverse();
  const venues = [
    ...new Set(
      props.data.events.flatMap((e) => (e.location ? [e.location] : [])),
    ),
  ].sort();
  const season =
    period === "Custom Range" &&
    start.endsWith("-01-01") &&
    end === start.slice(0, 4) + "-12-31" &&
    years.includes(start.slice(0, 4))
      ? start.slice(0, 4)
      : "";
  const range = [
    period === "Custom Range"
      ? season
        ? season + " Season"
        : start + " – " + end
      : period === "This Year"
        ? year + " Season"
        : period,
    venue,
    size,
  ]
    .filter(Boolean)
    .join(" · ");
  function profileURL(player: string) {
    const query = new URLSearchParams({ player, period });
    if (period === "Custom Range") {
      query.set("from", start);
      query.set("to", end);
    }
    if (venue) query.set("venue", venue);
    if (size) query.set("format", size);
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
    if (params.get("view") === "leaders") {
      view("Standings");
      where("");
      shape("");
      search("");
      setSort("rate");
      reverse(true);
      filter(false);
    }
    if (params.has("from")) from(params.get("from")!);
    if (params.has("to")) to(params.get("to")!);
  }, [params, select, from, to]);
  const {
    league: base,
    error,
    retry,
  } = useStats(props.data, period, start, end);
  const league = useMemo(
    () => base && scoped(base, props.data.events, venue, size),
    [base, props.data.events, venue, size],
  );
  const sizes = [...new Set(base?.games.map(format))].sort();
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
      <div className="season">
        <div className="row">
          <h1 className="app-page-title">Stats</h1>
          <Link className="text-link" to="/players">
            Manage players
          </Link>
        </div>
        <div className="season-picker row">
          <select
            aria-label="Date range"
            value={season || period}
            onChange={(e) => {
              const v = e.target.value;
              if (years.includes(v)) {
                from(v + "-01-01");
                to(v + "-12-31");
                select("Custom Range");
              } else {
                if (v === "Custom Range" && season) {
                  from(today());
                  to(today());
                }
                select(v as Period);
              }
            }}
          >
            {periods.map((p) => (
              <option key={p} value={p}>
                {p === "This Year" ? year + " Season" : p}
              </option>
            ))}
            {years.map((y) => (
              <option key={y} value={y}>
                {y} Season
              </option>
            ))}
          </select>
          <Filters
            venues={venues}
            sizes={sizes}
            values={{ venue, size, minimum, pair }}
            apply={(v) => {
              where(v.venue);
              shape(v.size);
              min(v.minimum);
              shared(v.pair);
            }}
          />
        </div>
        {period === "Custom Range" && !season && (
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
        <SectionTabs
          className="season-tabs main-stats"
          aria-label="Statistics views"
        >
          {["Standings", "Chemistry", "Rivalries", "Records", "Trends"].map(
            (t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => view(t)}>
                {t}
              </button>
            ),
          )}
        </SectionTabs>
        {error ? (
          <p role="alert">
            {error} <button onClick={retry}>Retry</button>
          </p>
        ) : !league ? (
          <p role="status">Loading statistics…</p>
        ) : (
          <>
            {league.games.length === 0 ? (
              <p>
                {(!venue && !size && !props.data.events.length) ||
                (period === "All Time" && !size && !venue)
                  ? "No games recorded"
                  : "No games in this range."}
              </p>
            ) : tab !== "Standings" ? (
              <SeasonView key={tab} tab={tab} league={league} minimum={pair} />
            ) : (
              <section className="standings">
                <label>
                  <input
                    placeholder="Find a player"
                    aria-label="Find a player"
                    type="search"
                    value={term}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <div className="row">
                  <button
                    aria-pressed={!qualified}
                    onClick={() => filter(false)}
                  >
                    All players
                  </button>
                  <button aria-pressed={qualified} onClick={() => filter(true)}>
                    Qualified ({minimum}+)
                  </button>
                </div>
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
                        <BoardHeader
                          {...order}
                          names={columns}
                          labels={titles}
                        />
                        <tbody>
                          {visible.map(({ line, place, qualified: q }) => (
                            <tr key={line.id}>
                              <th scope="row">
                                <button
                                  aria-label={"Profile for " + line.name}
                                  onClick={(e) =>
                                    open(line.id, e.currentTarget)
                                  }
                                >
                                  {place !== null ? "#" + place + " " : ""}
                                  {line.name}
                                </button>
                                {!q && (
                                  <small>
                                    Provisional · {minimum - line.gp} to qualify
                                  </small>
                                )}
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
                <details>
                  <summary>League overview</summary>
                  <Overview league={league} pair={pair} />
                </details>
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
                range={range}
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
        {league && !props.blocked && (
          <Comparison
            data={props.data}
            league={league}
            range={range.split(" · ")[0]}
            venue={venue}
            size={size}
            minimum={pair}
            individual={minimum}
          />
        )}
      </div>
    </>
  );
}

type FiltersValue = {
  venue: string;
  size: string;
  minimum: number;
  pair: number;
};
function Filters({
  venues,
  sizes,
  values,
  apply,
}: {
  venues: string[];
  sizes: string[];
  values: FiltersValue;
  apply: (v: FiltersValue) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, set] = useState(values);
  const source = useRef("");
  const applied = JSON.stringify(values);
  const defaults = {
    venue: "",
    size: "",
    minimum: provisionalGames,
    pair: defaultMeetings,
  };
  const count = (Object.keys(defaults) as (keyof FiltersValue)[]).filter(
    (k) => values[k] !== defaults[k],
  ).length;
  return (
    <>
      <button
        className="filter-open"
        aria-haspopup="dialog"
        onClick={() => {
          if (source.current !== applied) set(values);
          source.current = applied;
          ref.current!.showModal();
          ref.current!.scrollTop = 0;
        }}
      >
        <SlidersHorizontal size={18} />
        Filters{count > 0 && <b>{count}</b>}
      </button>
      <Sheet className="filter-sheet" ref={ref} aria-labelledby="sheet-title">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            apply(draft);
            ref.current!.close();
          }}
        >
          <div className="row">
            <h2 id="sheet-title">Stats filters</h2>
            <button
              type="button"
              onClick={() => {
                set(values);
                ref.current!.close();
              }}
            >
              Cancel
            </button>
          </div>
          <label>
            Location
            <select
              aria-label="Location"
              value={draft.venue}
              onChange={(e) => set({ ...draft, venue: e.target.value })}
            >
              <option value="">All locations</option>
              {[...new Set([...venues, draft.venue])]
                .filter(Boolean)
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
          <label>
            Recorded lineup size
            <select
              aria-label="Recorded lineup size"
              value={draft.size}
              onChange={(e) => set({ ...draft, size: e.target.value })}
            >
              <option value="">All sizes</option>
              {[...new Set([...sizes, draft.size])].filter(Boolean).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <small>
            Lineup sizes include all credited substitutes, even when they played
            at different times.
          </small>
          <h3>Qualification</h3>
          <div className="time">
            {(["minimum", "pair"] as const).map((k) => (
              <label key={k}>
                {k === "minimum" ? "Individual games" : "Shared games"}
                <input
                  type="number"
                  required
                  min="1"
                  max={Number.MAX_SAFE_INTEGER}
                  step="1"
                  inputMode="numeric"
                  value={draft[k] || ""}
                  onChange={(e) =>
                    set({ ...draft, [k]: Number(e.target.value) })
                  }
                />
              </label>
            ))}
          </div>
          <small>
            Players below the individual minimum stay provisional. Shared games
            apply to pairs and larger groups. These filters only change your
            view.
          </small>
          <details>
            <summary>Column guide</summary>
            {Object.entries(columns).map(([k, v]) => (
              <p key={k}>
                {v} · {titles[k as Metric]}
              </p>
            ))}
            <p>
              DIFF measures the team margin, not individual points. Parentheses
              show scored games.
            </p>
          </details>

          <div className="row sheet-buttons">
            <button type="button" onClick={() => set(defaults)}>
              Reset
            </button>
            <button className="action" type="submit">
              Apply
            </button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
