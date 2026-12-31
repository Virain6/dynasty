import { useContext } from "react";
import { AccountIdentity, readDefaults } from "./preferences";
import { useLayoutEffect, useState } from "react";
import { Link } from "react-router";
import { Warning } from "./Precision";
import { ArrowLeftRight, ChevronLeft, Undo2, RefreshCw } from "lucide-react";
import type { Booking, Snapshot } from "./domain";
import type { usePlay } from "./usePlay";
import { candidates, type Play, type Roster, teamName } from "./play";
import {
  adjust,
  point,
  changeSlot,
  indices,
  matches,
  participants,
  replacePlayer,
  result,
  rotation,
  sequence,
  setup,
  title,
  validation,
  type Court,
} from "./court";
import { courtKey, recall, remember } from "./courtStorage";
import "./court.css";

type Props = {
  play: Play;
  data: Snapshot;
  event: Booking;
  session: ReturnType<typeof usePlay>;
  roster: Roster;
  blocked: boolean;
};
type Picker = { side: number; out: string; returnTo?: Court };
export function RunMode({
  play,
  data,
  event,
  session,
  roster: { name, pool },
  blocked,
}: Props) {
  const { id: account } = useContext(AccountIdentity);
  const [defaults] = useState(() => readDefaults(account, event.id));
  const suggested = rotation(play, pool, defaults.rotation === "winner");
  const key = courtKey(data.group_id, event.id);
  const root = "/runs/" + event.id;
  const [d, set] = useState<Court>(() => {
    const existing = recall(key);
    return existing?.between
      ? setup(play, pool, suggested)
      : (existing ?? setup(play, pool, suggested));
  });
  const [storage, stored] = useState(true);
  const [pick, choose] = useState<Picker>();
  const [term, find] = useState("");
  const [editing, edit] = useState(false);
  const [changing, change] = useState(false);
  const [notice, tell] = useState("");
  const [ack, saved] = useState("");
  const [checking, check] = useState(false);
  const previous = play.games.find(
    (g) => g.submission_id === d.id || g.id === ack,
  );
  const recorded = !!previous || !!ack;
  const before = d.phase === "setup",
    review = d.phase === "result",
    score = d.phase === "score" || d.phase === "watch";
  const both = participants(d);

  const latestGame = play.games.find((g) => g.sequence === sequence(play));
  const stays =
    defaults.rotation === "winner" &&
    latestGame &&
    !latestGame.archived_at &&
    latestGame.source_soft_revision === play.revision &&
    (latestGame.winner_side === "A"
      ? latestGame.source_team_a
      : latestGame.source_team_b) ===
      suggested[0] + 1;
  const suggestion = stays ? "Suggested · Winner stays" : "Suggested matchup";
  const waiting = suggested.filter((i) => !d.slots.includes(i));
  const label = (i: number) => title(d.slots[i], i);
  const available = (id: string) =>
    play.players.some((p) => p.id === id && !p.archived_at);
  const unavailable = both.flat().filter((id) => !available(id));
  const notGoing = both
    .flat()
    .filter(
      (id) => available(id) && !pool.includes(id) && !d.only.includes(id),
    );
  const changed = d.reviewed !== play.revision;
  const newer = d.sequence !== sequence(play);
  const playable = d.sides.every((t) => t.length > 0);
  const issue = validation(d);
  const canSave =
    !issue && !changed && !unavailable.length && !notGoing.length && !newer;
  const game = previous?.sequence ?? d.sequence + 1;
  function update(patch: Partial<Court>) {
    set((old) => ({ ...old, ...patch }));
    tell("");
  }
  function reset(next: Court) {
    set(next);
    edit(false);
    change(false);
    choose(undefined);
    saved("");
    tell("");
  }
  function open(i: number, out = "") {
    choose({ side: i, out });
    find("");
  }
  function usePlayer(id: string) {
    if (!pick) return;
    const next = replacePlayer(d, pick.side, pick.out, id);
    if (id && !pool.includes(id) && !next.only.includes(id))
      next.only = [...next.only, id];
    update(next);
    choose(undefined);
  }
  function forget(i: number, id: string) {
    if (
      !confirm(
        "Remove " +
          name(id) +
          " from the result? Only do this if they did not play.",
      )
    )
      return;
    update({
      bench: d.bench.map((t, j) => (j === i ? t.filter((p) => p !== id) : t)),
    });
  }
  function final() {
    const [a, b] = d.scores;
    const scored = !!(a || b);
    update({
      phase: "result",
      scored,
      winner: scored && a && b && +a !== +b ? (+a > +b ? "A" : "B") : "",
    });
    edit(false);
  }
  async function save() {
    if (!canSave || checking || session.busy || session.pending) return;
    check(true);
    try {
      const latest = await session.load();
      if (!latest) return;
      if (latest.games.some((g) => g.submission_id === d.id)) return;
      if (latest.revision !== d.reviewed || sequence(latest) !== d.sequence)
        return;
      const duplicate = latest.games.find((g) => matches(d, g));
      if (
        duplicate &&
        !confirm(
          "Matches Game " + duplicate.sequence + ". Save a separate game?",
        )
      )
        return;
      session.submit(
        result(d),
        (id) => {
          saved(id);
          remember(key, null);
        },
        d.id,
      );
    } finally {
      check(false);
    }
  }
  useLayoutEffect(() => {
    if (!blocked)
      stored(
        remember(
          key,
          recorded
            ? previous && event.status === "in_progress"
              ? { ...setup(play, pool, suggested), between: true }
              : null
            : d,
        ),
      );
  }, [d, key, recorded, blocked, previous, event.status]);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [d.phase, !!pick, recorded, editing, changing]);
  const back = (
    <Link to={root} className="text-link">
      <ChevronLeft size={18} />
      Run
    </Link>
  );
  if (blocked || event.status === "cancelled")
    return (
      <div className="court">
        {back}
        <p>
          {blocked
            ? "Finish the open game draft before entering Run Mode."
            : "Reopen this run to record games."}
        </p>
        <Link className="text-link" to={root + "?tab=Games"}>
          Games
        </Link>
      </div>
    );
  const header = (
    <div className="row court-head">
      {back}
      <span>Run Mode</span>
      <button aria-label="Refresh court" onClick={() => session.load()}>
        <RefreshCw size={18} />
      </button>
    </div>
  );
  const teamTitle = (i: number) => <h2>{label(i)}</h2>;
  const controls = (
    <div className="court-actions">
      {before ? (
        <>
          <button
            className="outline"
            onClick={() => {
              edit(false);
              change(!changing);
            }}
          >
            {changing ? "Done" : "Change matchup"}
          </button>
          <button
            className="outline"
            onClick={() => {
              change(false);
              edit(!editing);
            }}
          >
            {editing ? "Done editing" : "Edit lineups"}
          </button>
          <button
            className="action"
            disabled={
              !playable ||
              !!unavailable.length ||
              !!notGoing.length ||
              changed ||
              newer
            }
            onClick={() => {
              edit(false);
              change(false);
              update({ phase: "live" });
            }}
          >
            Start game
          </button>
        </>
      ) : (
        <>
          <button
            className="outline"
            onClick={() => update({ phase: "score" })}
          >
            Open scoreboard
          </button>
          <button className="action" onClick={final}>
            Record result
          </button>
        </>
      )}
    </div>
  );
  const warnings = (
    <>
      {!storage && (
        <Warning>Tab recovery unavailable. Keep this page open.</Warning>
      )}
      {!recorded && (changed || newer) && (
        <div role="alert">
          {newer
            ? "Another result was saved. Review Games before continuing."
            : "Shared teams changed. Your lineup is unchanged."}
          <Link to={root + "?tab=Games"} className="text-link">
            Games
          </Link>
          <button
            onClick={() =>
              update({ reviewed: play.revision, sequence: sequence(play) })
            }
          >
            Keep this game
          </button>
        </div>
      )}
      {!recorded && !!notGoing.length && (
        <p role="alert">
          {notGoing.map(name).join(", ")} · No longer going.{" "}
          <button onClick={() => update({ only: [...d.only, ...notGoing] })}>
            Keep for this game only
          </button>
        </p>
      )}
      {!recorded && !!unavailable.length && (
        <p role="alert">Restore or remove {unavailable.map(name).join(", ")}</p>
      )}
      {notice && <p role="status">{notice}</p>}
    </>
  );
  if (recorded) {
    const next = setup(play, pool, suggested);
    const again = d.revision === play.revision && d.slots.every((i) => i >= 0);
    const keep = d.sides.every(
      (t) => t.length && t.every((p) => pool.includes(p)),
    );
    return (
      <div className="court">
        {header}
        <div className="court-title">
          <p>Game {game} saved</p>
          <h1>Next game</h1>
        </div>
        {previous && (
          <p>
            {previous.archived_at
              ? "Archived"
              : label(previous.winner_side === "A" ? 0 : 1) + " won"}{" "}
            {previous.score_a !== null &&
              " · " + previous.score_a + " – " + previous.score_b}
          </p>
        )}
        <p className="kicker">{suggestion}</p>
        <div className="match">
          {indices.map((i) => (
            <div key={i} data-color={next.slots[i]}>
              <h2>{title(next.slots[i], i)}</h2>
              {next.sides[i].map((id) => (
                <p key={id}>{name(id)}</p>
              ))}
              {next.sides[i].length <
                Math.max(event.target_team_size, next.sides[1 - i].length) && (
                <button
                  className="pickup"
                  disabled={!previous}
                  onClick={() => {
                    reset(next);
                    find("");
                    choose({ side: i, out: "", returnTo: d });
                  }}
                >
                  + Pickup {title(next.slots[i], i)}
                </button>
              )}
            </div>
          ))}
        </div>
        <p>Saved teams reset pickups and substitutions.</p>
        <button
          className="action"
          disabled={!previous}
          onClick={() => reset(next)}
        >
          Next matchup →
        </button>
        {again && (
          <button onClick={() => reset(setup(play, pool, d.slots))}>
            Rematch
          </button>
        )}
        {keep && (
          <button
            onClick={() =>
              reset({
                ...setup(play, pool, again ? d.slots : [-1, -1]),
                sides: d.sides.map((t) => [...t]),
              })
            }
          >
            Keep finishing lineups
          </button>
        )}
        <Link to={root + "?tab=Teams"} className="text-link">
          Edit teams
        </Link>
        <Link to={root + "?tab=Games"} className="text-link">
          Review games
        </Link>
      </div>
    );
  }
  if (pick) {
    const { side: i, out } = pick;
    const rest = waiting.flatMap((j) => play.teams[j]);
    const options = candidates(data, term, pool, rest, [
      ...both[1 - i],
      ...d.sides[i],
    ]);
    return (
      <div className="court pickup-list">
        <button
          onClick={() =>
            pick.returnTo ? reset(pick.returnTo) : choose(undefined)
          }
        >
          <ChevronLeft />
          Cancel
        </button>
        <h1>{out ? "Replace " + name(out) : "Add pickup"}</h1>
        <p className="kicker">
          {label(i)} · Game {game} only
        </p>
        {out && (
          <p>
            {before
              ? "The outgoing player receives no result."
              : "Both players receive this game’s result."}
          </p>
        )}
        <input
          type="search"
          aria-label="Find pickup"
          placeholder="Find a player"
          value={term}
          onChange={(e) => find(e.target.value)}
        />
        {out && (
          <button onClick={() => usePlayer("")}>
            {before ? "Sit out this game" : "Bench and keep credit"}
          </button>
        )}
        {!options.length && <p>No eligible players found.</p>}
        {options.map(({ id, rank }) => {
          const source = play.teams.findIndex((t) => t.includes(id));
          return (
            <button
              className="candidate"
              key={id}
              onClick={() => usePlayer(id)}
            >
              <b>{name(id)}</b>
              <span>
                {d.bench[i].includes(id)
                  ? "Return"
                  : rank === 0
                    ? teamName(source)
                    : rank === 1
                      ? "Going"
                      : "Game only"}{" "}
                +
              </span>
            </button>
          );
        })}
      </div>
    );
  }
  if (score)
    return (
      <div
        className={"court scoreboard " + (d.phase === "watch" ? "watch" : "")}
      >
        <div className="row court-head">
          <button onClick={() => update({ phase: "live" })}>
            <ChevronLeft />
            Game {game}
          </button>
          <Link className="text-link" to={root}>
            Run
          </Link>
          <button
            onClick={() =>
              update({ phase: d.phase === "score" ? "watch" : "score" })
            }
          >
            {d.phase === "score" ? "Spectator view" : "Scorekeeper"}
          </button>
        </div>
        {!storage && (
          <Warning>
            Recovery unavailable. Keep this tab open until you save.
          </Warning>
        )}
        <div className="score-grid">
          {(d.reverse ? [1, 0] : indices).map((i) => (
            <div key={i} data-color={d.slots[i] < 0 ? i : d.slots[i]}>
              {teamTitle(i)}
              <strong
                style={
                  {
                    "--digits": Math.max(2, d.scores[i].length),
                  } as React.CSSProperties
                }
              >
                {d.scores[i].padStart(2, "0")}
              </strong>
              {d.phase === "score" && (
                <div className="points">
                  {(defaults.scoring === "twos" ? [2, 3] : [1, 2]).map((n) => (
                    <button
                      key={n}
                      aria-label={label(i) + " plus " + n}
                      onClick={() => update(point(d, i, n))}
                    >
                      +{n}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        {d.phase === "score" ? (
          <div className="court-actions">
            <button
              disabled={!d.undo.length}
              onClick={() =>
                update({
                  scores: d.undo.at(-1)!,
                  undo: d.undo.slice(0, -1),
                  winner: "",
                })
              }
            >
              <Undo2 />
              Undo
            </button>
            <button onClick={() => update({ reverse: !d.reverse })}>
              <ArrowLeftRight />
              Swap sides
            </button>
            <button onClick={() => edit(!editing)}>Adjust score</button>
            {editing && <ScoreInputs d={d} update={update} />}
            <button className="action" onClick={final}>
              Record result
            </button>
          </div>
        ) : (
          <p>
            Live · Game {game}{" "}
            {waiting.length > 0 && " · Waiting " + teamName(waiting[0])}
          </p>
        )}
      </div>
    );
  return (
    <div className="court" inert={checking}>
      {header}
      <div className="court-title">
        {review && <p>Game {game}</p>}
        <h1>{review ? "Record result" : "Game " + game}</h1>
        <span className="kicker">
          {before
            ? indices.every((i) => d.slots[i] === (suggested[i] ?? -1))
              ? suggestion
              : "Manual matchup"
            : review
              ? "Review before saving"
              : "Live · This device"}
        </span>
      </div>
      {warnings}
      {review ? (
        <>
          <div className="court-actions">
            {["Winner only", "Final score"].map((text, i) => (
              <button
                key={text}
                aria-pressed={d.scored === !!i}
                onClick={() => update({ scored: !!i })}
              >
                {text}
              </button>
            ))}
          </div>
          {d.scored && <ScoreInputs d={d} update={update} />}
          <div className="match winners">
            {indices.map((i) => (
              <button
                key={i}
                data-color={d.slots[i] < 0 ? i : d.slots[i]}
                aria-pressed={d.winner === (i ? "B" : "A")}
                onClick={() => update({ winner: i ? "B" : "A" })}
              >
                {label(i)} wins
              </button>
            ))}
          </div>
          {issue && <p role="status">{issue}</p>}
          <h3>Everyone credited</h3>
          {indices.map((i) => (
            <p key={i}>
              <b>{label(i)}</b> · {both[i].map(name).join(", ")}
            </p>
          ))}
          <button onClick={() => edit(!editing)}>Review lineups</button>
          {editing &&
            indices.map((i) => (
              <div key={i}>
                {d.sides[i].map((id) => (
                  <button key={id} onClick={() => open(i, id)}>
                    Substitute {name(id)}
                  </button>
                ))}
                <button onClick={() => open(i)}>Add to {label(i)}</button>
                {d.bench[i].map((id) => (
                  <button key={id} onClick={() => forget(i, id)}>
                    Did not play · {name(id)}
                  </button>
                ))}
              </div>
            ))}
          <button
            className="action"
            disabled={!canSave || checking}
            onClick={save}
          >
            Save result
          </button>
          <button
            onClick={() => {
              edit(false);
              update({ phase: "live" });
            }}
          >
            Back to game
          </button>
        </>
      ) : (
        <>
          {changing && (
            <div className="match">
              {indices.map((i) => (
                <label key={i}>
                  Side {i ? "B" : "A"}
                  <select
                    value={d.slots[i]}
                    onChange={(e) => {
                      const slot = +e.target.value;
                      const next = changeSlot(d, i, slot, play, pool);
                      if (!next)
                        return tell(
                          d.revision !== play.revision
                            ? "Reset to load the new shared teams."
                            : "Remove borrowed players from the opposite side first.",
                        );
                      const original =
                        play.teams[d.slots[i]]?.filter((id) =>
                          pool.includes(id),
                        ) ?? [];
                      if (
                        next.sides[i] !== d.sides[1 - i] &&
                        original.join() !== d.sides[i].join() &&
                        !confirm("Replace this edited lineup?")
                      )
                        return;
                      update(next);
                    }}
                  >
                    <option value={-1}>Custom</option>
                    {play.teams.map((_, j) => (
                      <option key={j} value={j}>
                        {teamName(j)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          <div className="match">
            {indices.map((i) => (
              <div key={i} data-color={d.slots[i] < 0 ? i : d.slots[i]}>
                {teamTitle(i)}
                {d.sides[i].map((id) => (
                  <button
                    className="on-court"
                    key={id}
                    aria-label={
                      (before ? "Replace " : "Substitute ") + name(id)
                    }
                    onClick={() => open(i, id)}
                  >
                    {name(id)}
                  </button>
                ))}
                {(editing ||
                  d.sides[i].length < event.target_team_size ||
                  !before) && (
                  <button className="pickup" onClick={() => open(i)}>
                    + Pickup {label(i)}
                  </button>
                )}
                {!!d.bench[i].length && (
                  <p>Also played · {d.bench[i].map(name).join(", ")}</p>
                )}
              </div>
            ))}
          </div>
          <p>
            {before
              ? "Tap a player to replace or sit out."
              : "Tap a player to substitute. Both receive credit."}
          </p>
          {!!waiting.length && (
            <div className="waiting">
              <h3>Waiting · {waiting.map(teamName).join(" / ")}</h3>
              <p>
                {waiting
                  .flatMap((i) => play.teams[i])
                  .filter(
                    (id) => pool.includes(id) && !both.flat().includes(id),
                  )
                  .map(name)
                  .join(" · ")}
              </p>
            </div>
          )}
          {controls}
        </>
      )}
      {before && (
        <Link className="text-link" to={root + "?tab=Teams"}>
          Edit shared teams
        </Link>
      )}
      <button
        className="danger"
        onClick={() => {
          if (confirm("Discard this unsaved game and reload shared teams?"))
            reset(setup(play, pool, suggested));
        }}
      >
        Reset game
      </button>
    </div>
  );
}
function ScoreInputs({
  d,
  update,
}: {
  d: Court;
  update: (patch: Partial<Court>) => void;
}) {
  return (
    <div className="match score-inputs">
      {indices.map((i) => (
        <label key={i}>
          {title(d.slots[i], i)} score
          <input
            type="text"
            inputMode="numeric"
            value={d.scores[i]}
            onChange={(e) => update(adjust(d, i, e.target.value))}
          />
        </label>
      ))}
    </div>
  );
}
