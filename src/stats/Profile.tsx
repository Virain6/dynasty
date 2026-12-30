import { Emblem } from "../Brand";
import { SectionTabs } from "../Precision";
import { Splits, Trend } from "./Performance";
import { milestones, recentRuns } from "./playerFacts";
import { useCompare } from "./PairSummary";
import { useLayoutEffect, useRef, useState, type TouchEvent } from "react";
import { Link } from "react-router";
import { PlayerForm } from "../PlayerForm";
import type { Screen } from "../useRuns";
import { local } from "../domain";
import { leaders, type League, type Line } from "./analytics";
import { Metrics, pct } from "./Display";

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
  const [tab, view] = useState("Overview");
  const [mode, split] = useState("Individual");
  const [comparing, compare] = useState(false);
  const open = useCompare();
  const earned = line && range === "All Time" ? milestones(line) : [];
  const runs = line ? recentRuns(line) : [];
  const runLink = ([key, r]: (typeof runs)[number]) => (
    <Link key={key} className="run-link" to={"/runs/" + key}>
      {local(r.date).slice(0, 10)} · {r.title}
      <b>
        {r.w}–{r.l} ↗
      </b>
    </Link>
  );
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
    compare(false);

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
        "button,a,svg,summary,input,select,.stat-scroll,form",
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
          <button onClick={close} aria-label="Close">
            ‹ Back
          </button>
          <button
            aria-label="Previous"
            disabled={editing || at <= 0}
            onClick={() => move(-1)}
          >
            ←
          </button>
          <button
            aria-label="Next"
            disabled={editing || at < 0 || at === order.length - 1}
            onClick={() => move(1)}
          >
            →
          </button>
          {line && (
            <button
              onClick={() => {
                compare(!comparing);
              }}
            >
              {comparing ? "Done" : "Compare ⇄"}
            </button>
          )}
        </div>
        <h2 id="profile-title" aria-live="polite">
          {line?.name ?? player?.display_name ?? "Player"}
        </h2>
        <small>
          {range}
          {at >= 0 && " · " + (at + 1) + " of " + order.length}
          {player?.roster_type === "guest" && " · Guest"}
        </small>
      </div>
      {comparing && line ? (
        <>
          <label>
            Compare with
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) open([id, e.target.value], "Profile");
              }}
            >
              <option value="">Select player</option>
              {league.lines
                .filter((l) => l.id !== id)
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </select>
          </label>
        </>
      ) : (
        <>
          <SectionTabs className="profile-tabs">
            {["Overview", "Performance", "Legacy"].map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => {
                  view(t);
                  edit(false);
                  ref.current!.scrollTop = 0;
                }}
              >
                {t}
              </button>
            ))}
          </SectionTabs>
          {!line ? (
            <p>No results for this player in the current range.</p>
          ) : (
            <>
              {tab === "Overview" && (
                <>
                  <h3>
                    {range === "All Time" ? "Career record" : "Selected record"}
                  </h3>
                  <div className="career">
                    {line.w} W <span>{line.l} L</span>
                  </div>
                  <p>
                    {line.gp} games · {pct(line.rate)} win rate
                  </p>
                  <small>
                    {place ? metric + " rank " + place : "Unranked"}
                    {!qualified && " · Provisional"}
                  </small>
                  <h3>Last {line.recent.gp}</h3>
                  <p>
                    {line.recent.w} wins · {line.recent.l} losses
                  </p>
                  <div className="form-strip">
                    {line.history.slice(-10).map((h) => (
                      <b key={h.game.id} data-win={h.win}>
                        {h.win ? "W" : "L"}
                      </b>
                    ))}
                  </div>
                  <h3>Last run</h3>
                  {runs.slice(0, 1).map(runLink)}
                  {earned.length > 0 && (
                    <button className="earned" onClick={() => view("Legacy")}>
                      {earned[0].n === 1
                        ? "First win"
                        : earned[0].n + " career wins"}{" "}
                      ↗
                    </button>
                  )}
                </>
              )}
              {tab === "Performance" && (
                <>
                  <SectionTabs className="profile-tabs sub">
                    {["Individual", "Teammates", "Opponents"].map((t) => (
                      <button
                        key={t}
                        aria-pressed={mode === t}
                        onClick={() => split(t)}
                      >
                        {t}
                      </button>
                    ))}
                  </SectionTabs>
                  {mode === "Individual" ? (
                    <>
                      <Trend key={id} line={line} />
                      <h3>Recent runs</h3>
                      {runs.map(runLink)}
                      <Metrics line={line} />
                      <small>
                        Team differential uses {line.scored} scored games. It
                        measures team margins, not personal scoring.
                      </small>
                    </>
                  ) : (
                    <Splits
                      key={mode}
                      line={line}
                      league={league}
                      pair={pair}
                      opponents={mode === "Opponents"}
                    />
                  )}
                </>
              )}
              {tab === "Legacy" && (
                <>
                  {earned.length > 0 ? (
                    <div className="badge-number">
                      <Emblem />
                      {earned[0].n}
                      <span>
                        {earned[0].n === 1 ? "First win" : "Career wins"}
                      </span>
                    </div>
                  ) : (
                    <p>
                      {range === "All Time"
                        ? "No career win milestones yet."
                        : "Open Players for all-time milestones."}
                    </p>
                  )}
                  <h3>Personal bests · {range}</h3>
                  <p>Longest win streak · {line.best}</p>
                  <p>
                    Unique teammates ·{" "}
                    {new Set(line.history.flatMap((h) => h.mates)).size}
                  </p>
                  {leaders([...line.events], (entry) => entry[1] || null).map(
                    ([eventId, w]) => (
                      <Link
                        key={eventId}
                        className="text-link"
                        to={"/runs/" + eventId}
                      >
                        Most wins in one run · {w} ·{" "}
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
                  {!!earned.length && <h3>Milestones</h3>}
                  {earned.map(({ n, at: h }) => (
                    <Link
                      key={n}
                      className="run-link"
                      to={"/runs/" + h.event.id + "/games/" + h.game.id}
                    >
                      {n === 1 ? "First win" : n + "th win"}
                      <span>{local(h.event.starts_at).slice(0, 10)} ↗</span>
                    </Link>
                  ))}
                </>
              )}
            </>
          )}
          {tab === "Overview" && player && (
            <>
              <button onClick={() => edit(!editing)}>
                {editing ? "Close editor" : "Edit player"}
              </button>
              {editing && (
                <>
                  <PlayerForm
                    player={player}
                    data={data}
                    save={save}
                    close={() => edit(false)}
                  />
                </>
              )}
            </>
          )}
          {line && tab === "Overview" && (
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
                      {local(h.event.starts_at).slice(0, 10)} · {h.event.title}{" "}
                      · Game {h.game.sequence}
                    </Link>
                    <h3>
                      {h.win ? "Win" : "Loss"} · Side {h.side} ·{" "}
                      {h.game.score_a === null
                        ? "No score"
                        : "A " + h.game.score_a + " – " + h.game.score_b + " B"}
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
          )}
        </>
      )}
    </dialog>
  );
}
