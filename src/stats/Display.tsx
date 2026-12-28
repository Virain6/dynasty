import { useState } from "react";
import { Link } from "react-router";
import {
  columns,
  leaders,
  type Line,
  type League,
  type Metric,
} from "./analytics";
export const pct = (v: number | null) =>
  v === null ? "—" : (v * 100).toFixed(1) + "%";
export const signed = (v: number | null) =>
  v === null ? "—" : (v > 0 ? "+" : "") + v.toFixed(1);
export const streak = (v: number) => (v > 0 ? "W" + v : "L" + -v);
export const sample = (r: {
  w: number;
  l: number;
  gp: number;
  rate: number | null;
}) => r.w + "–" + r.l + " · " + pct(r.rate) + " (" + r.gp + " GP)";
export const titles: Record<Metric, string> = {
  gp: "Games played",
  w: "Wins",
  l: "Losses",
  rate: "Win percentage",
  ev: "Events played",
  streak: "Current streak",
  best: "Longest winning streak",
  l10: "Last ten, sorted by win rate",
  diff: "Average team point differential, scored games only",
};
export function cell(p: Line, k: Metric) {
  switch (k) {
    case "rate":
      return pct(p.rate);
    case "streak":
      return streak(p.streak);
    case "l10":
      return p.recent.w + "–" + p.recent.l;
    case "diff":
      return (
        <>
          {signed(p.diff)} <small>({p.scored})</small>
        </>
      );
    default:
      return p[k];
  }
}
export function Metrics({ line }: { line: Line }) {
  return (
    <dl className="metrics">
      {(Object.keys(columns) as Metric[]).map((k) => (
        <div key={k}>
          <dt>{titles[k].split(",")[0]}</dt>
          <dd>{cell(line, k)}</dd>
        </div>
      ))}
    </dl>
  );
}
export function BoardHeader<K extends string>({
  names,
  labels,
  sort,
  desc,
  change,
  extra = [],
}: {
  extra?: string[];
  names: Record<K, string>;
  labels?: Partial<Record<K, string>>;
  sort: K;
  desc: boolean;
  change: (k: K) => void;
}) {
  return (
    <thead>
      <tr>
        <th scope="col">Player</th>
        {(Object.keys(names) as K[]).map((k) => (
          <th
            scope="col"
            key={k}
            aria-sort={
              sort === k ? (desc ? "descending" : "ascending") : "none"
            }
          >
            <button
              title={labels?.[k]}
              aria-label={"Sort by " + (labels?.[k] ?? names[k])}
              onClick={() => change(k)}
            >
              {names[k]}
              {sort === k ? (desc ? " ↓" : " ↑") : ""}
            </button>
          </th>
        ))}
        {extra.map((t) => (
          <th scope="col" key={t}>
            {t}
          </th>
        ))}
      </tr>
    </thead>
  );
}
export function useOrder<K extends string>(initial: K) {
  const [sort, set] = useState(initial),
    [desc, reverse] = useState(true);
  return {
    sort,
    desc,
    change: (k: K) => {
      reverse(k === sort ? !desc : true);
      set(k);
    },
  };
}
export function Overview({
  league: l,
  pair,
}: {
  league: League;
  pair: number;
}) {
  const duos = leaders(l.duos, (d) => (d.gp >= pair ? d.rate : null));
  const margins = leaders(l.games, (g) =>
    g.score_a === null ? null : Math.abs(g.score_a - g.score_b!),
  );
  const [expanded, expand] = useState(false);
  return (
    <section aria-label="League overview">
      <h2>League overview</h2>
      <dl className="metrics">
        {[
          ["Played events", l.played],
          ["Games", l.games.length],
          ["Participants", l.lines.length],
          ["Games / event", l.average?.toFixed(1) ?? "—"],
        ].map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        {l.scheduled} scheduled · A booking counts as played only when it has a
        result, regardless of status.
      </p>
      {!!l.played && (
        <details onToggle={(e) => expand(e.currentTarget.open)}>
          <summary>Monthly activity and records</summary>
          {expanded && (
            <>
              {l.activity.map((m) => (
                <p key={m.month}>
                  {m.month} · {m.events.size} events · {m.games} games ·{" "}
                  {m.players.size} players
                </p>
              ))}
              <small>Active months only, within the selected dates.</small>
              <h3>Most games</h3>
              {leaders(l.lines, (p) => p.gp).map((p) => (
                <p key={p.id}>
                  {p.name} · {p.gp} GP
                </p>
              ))}
              <h3>Longest winning streak</h3>
              {leaders(l.lines, (p) => p.best).map((p) => (
                <p key={p.id}>
                  {p.name} · W{p.best} ({p.gp} GP)
                </p>
              ))}
              <h3>Best duo · minimum {pair} games</h3>
              {!duos.length && <p>No qualifying duo yet.</p>}
              {duos.map((d) => (
                <p key={d.ids.join()}>
                  {d.ids.map(l.label).join(" + ")} · {sample(d)}
                </p>
              ))}
              <h3>Largest team margin</h3>
              {!margins.length && <p>No recorded scores.</p>}
              {margins.map((g) => (
                <Link
                  key={g.id}
                  className="text-link"
                  to={"/runs/" + g.event_id + "/games/" + g.id}
                >
                  {l.events.get(g.event_id)?.title} · Game {g.sequence} ·{" "}
                  {g.score_a}–{g.score_b} (+{Math.abs(g.score_a! - g.score_b!)})
                </Link>
              ))}
            </>
          )}
        </details>
      )}
    </section>
  );
}
