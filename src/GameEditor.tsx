import { sideName } from "./recap";
import { useEffect, useState } from "react";
import { PlayerForm } from "./Players";
import {
  candidates,
  teamName,
  differences,
  invalidResult,
  type Game,
  type Play,
  type Roster,
} from "./play";
import type { Screen } from "./useRuns";
import type { Submit } from "./usePlay";

type Props = Screen & {
  event: string;
  play: Play;
  base: Play;
  original?: Game;
  pickup?: number;
  roster: Roster;
  submit: Submit;
  close: (id?: string) => void;
  reload: () => void;
};
export function GameEditor({
  data,
  save,
  event,
  play,
  base,
  original,
  pickup,
  roster: { name, pool },
  submit,
  close,
  reload,
}: Props) {
  // The router and the shared app shell stay mounted during inline recording.
  useEffect(() => {
    function leave(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    function navigate(e: MouseEvent) {
      if (
        e.target instanceof Element &&
        e.target.closest("a[href]") &&
        !e.target
          .closest("a[href]")
          ?.getAttribute("href")
          ?.split("?")[0]
          .endsWith("/runs/" + event) &&
        !e.metaKey &&
        !e.ctrlKey &&
        !confirm("Leave and discard this game draft?")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", navigate, true);
    };
  }, [event]);
  const defaults = base.teams;
  const auto = defaults.length === 2 && !original;
  const [sources, choose] = useState<(number | null)[]>(
    auto ? [1, 2] : [pickup === undefined ? null : pickup + 1, null],
  );
  const [sides, set] = useState(() =>
    original
      ? [original.a, original.b]
      : auto
        ? defaults.map((t) => [...t])
        : ([
            pickup === undefined ? [] : [...defaults[pickup]],
            [],
          ] as string[][]),
  );
  const [winner, win] = useState<string>(original?.winner_side ?? "");
  const [x, scoreA] = useState(original?.score_a?.toString() ?? "");
  const [y, scoreB] = useState(original?.score_b?.toString() ?? "");
  const [only, allow] = useState<string[]>([]);
  const [adding, add] = useState<number | undefined>(
    pickup === undefined ? undefined : auto ? pickup : 0,
  );
  const [term, find] = useState("");
  const [guest, create] = useState(false);
  const [notice, report] = useState("");
  const [reviewed, review] = useState(base.revision);
  const [accepted, accept] = useState("");
  const [version, revise] = useState(original?.version ?? 0);
  const current = play.games.find((g) => g.id === original?.id);
  const conflict = original && current?.version !== version;
  const changed = !original && reviewed !== play.revision;
  const diff = differences(defaults, pool);
  const stale = !original && defaults.length > 0 && diff.stale;
  const stamp = JSON.stringify(diff);
  const playing = sides.flat();
  const rest = defaults.filter((_, i) => !sources.includes(i + 1)).flat();
  const eligible = candidates(data, term, pool, rest, playing);
  const invalid = invalidResult(sides[0], sides[1], winner, x, y);
  function replace(i: number, ids: string[]) {
    set((prev) => prev.map((t, j) => (i === j ? ids : t)));
    report("");
  }
  function select(i: number, n: number) {
    const next = defaults[n - 1] ?? [];
    if (next.some((p) => sides[1 - i].includes(p))) {
      report(
        "Player overlap. Remove shared players from the opposing side first.",
      );
      return;
    }
    if (sides[i].length && !confirm("Replace this lineup?")) return;
    choose(sources.map((v, j) => (i === j ? n || null : v)));
    replace(i, [...next]);
    add(undefined);
  }
  function include(id: string, single = false) {
    if (adding === undefined) return;
    if (single) allow((prev) => [...prev, id]);
    set((prev) => prev.map((t, i) => (i === adding ? [...t, id] : t)));
    add(undefined);
    find("");
    create(false);
  }
  async function confirmPlayer(id: string) {
    const row = data.attendance.find(
      (a) => a.event_id === event && a.player_id === id,
    );
    if (
      await save({
        op: "rsvp",
        id,
        event_id: event,
        status: "yes",
        version: row?.version ?? 0,
      })
    )
      include(id);
  }
  function issue(id: string) {
    const p = data.players.find((p) => p.id === id);
    if (
      !p ||
      (p.archived_at &&
        ![...(current?.a ?? []), ...(current?.b ?? [])].includes(id))
    )
      return "Restore or remove";
    if (!original && !pool.includes(id) && !only.includes(id))
      return "Review RSVP";
  }
  function record() {
    if (
      original &&
      current &&
      current.winner_side !== winner &&
      !confirm(
        "Change Game " +
          original.sequence +
          " winner to " +
          sideName(original, winner === "A" ? 0 : 1) +
          "? Results will update for all participants.",
      )
    )
      return;
    const score_a = x ? +x : null,
      score_b = y ? +y : null;
    const same = (a: string[], b: string[]) =>
      a.length === b.length && a.every((id) => b.includes(id));
    const match =
      !original &&
      play.games
        .slice(0, 5)
        .find(
          (g) =>
            !g.archived_at &&
            g.winner_side === winner &&
            g.score_a === score_a &&
            g.score_b === score_b &&
            same(g.a, sides[0]) &&
            same(g.b, sides[1]),
        );
    if (
      match &&
      !confirm(
        "Matches Game " +
          match.sequence +
          ". Record another game? Cancel to review history.",
      )
    )
      return;
    submit(
      {
        op: "game",
        id: original?.id,
        version,
        a: sides[0],
        b: sides[1],
        only: only.filter((p) => playing.includes(p)),
        winner_side: winner,
        score_a,
        score_b,
        reviewed,
        source_team_a: sources[0],
        source_team_b: sources[1],
        source_soft_revision: sources.some(Boolean) ? base.revision : null,
      },
      close,
    );
  }
  return (
    <div className="editor">
      <h3>{original ? "Correct Game " + original.sequence : "New game"}</h3>
      {changed && (
        <div role="alert">
          Saved teams changed. This draft is unchanged.
          <button onClick={() => review(play.revision)}>
            Keep this lineup
          </button>
          <button onClick={reload}>Reload teams</button>
        </div>
      )}
      {stale && accepted !== stamp && (
        <div role="alert">
          Attendance changed.
          {diff.added.length > 0 && (
            <p>Added · {diff.added.map(name).join(", ")}</p>
          )}
          {diff.removed.length > 0 && (
            <p>Unavailable · {diff.removed.map(name).join(", ")}</p>
          )}
          <button onClick={() => accept(stamp)}>Review complete</button>
        </div>
      )}
      {conflict && (
        <div role="alert">
          Game changed.{" "}
          {current?.archived_at
            ? "Archived. Restore before correcting."
            : current && (
                <>
                  Latest winner {current.winner_side} · {current.score_a ?? "—"}{" "}
                  / {current.score_b ?? "—"}
                  <p>
                    {current.a.map(name).join(", ")} vs{" "}
                    {current.b.map(name).join(", ")}
                  </p>
                  <button onClick={() => revise(current.version)}>
                    Keep my correction
                  </button>
                </>
              )}
        </div>
      )}
      {notice && <p role="alert">{notice}</p>}
      {original && (
        <div className="editor-sides">
          <span>{sideName(original, 0)}</span>
          <span>{sideName(original, 1)}</span>
        </div>
      )}
      <div className="row">
        {["A", "B"].map((side) => (
          <button
            key={side}
            aria-pressed={winner === side}
            onClick={() => win(side)}
          >
            {side} wins{winner === side ? " ✓" : ""}
          </button>
        ))}
      </div>
      <details open={original?.score_a != null}>
        <summary>Optional scores</summary>
        <div className="time">
          <label>
            Score A
            <input
              inputMode="numeric"
              value={x}
              onChange={(e) => scoreA(e.target.value)}
            />
          </label>
          <label>
            Score B
            <input
              inputMode="numeric"
              value={y}
              onChange={(e) => scoreB(e.target.value)}
            />
          </label>
        </div>
        <button
          onClick={() => {
            scoreA("");
            scoreB("");
          }}
        >
          Clear scores · Winner only
        </button>
      </details>
      <h3>Participants</h3>
      {sides.map((t, i) => {
        const side = i ? "B" : "A";
        return (
          <div
            key={side}
            className="item"
            role="group"
            aria-label={"Side " + side}
          >
            {!original && defaults.length ? (
              <label>
                Side {side}
                <select
                  value={sources[i] ?? 0}
                  onChange={(e) => select(i, +e.target.value)}
                >
                  <option value={0}>Custom</option>
                  {defaults.map((team, j) => (
                    <option
                      disabled={sources[1 - i] === j + 1}
                      key={j}
                      value={j + 1}
                    >
                      {teamName(j)} · {team.map(name).join(", ")}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <h3>
                Side {side}
                {original &&
                (i ? original.source_team_b : original.source_team_a)
                  ? " · " + sideName(original, i)
                  : ""}
              </h3>
            )}
            {t.map((id) => (
              <div className="row" key={id}>
                <span>
                  {name(id)}
                  {only.includes(id) && " · This game only"}
                </span>
                <div>
                  <button
                    aria-label={"Move " + name(id) + " to " + (i ? "A" : "B")}
                    onClick={() =>
                      set(
                        sides.map((line, j) =>
                          j === i
                            ? line.filter((p) => p !== id)
                            : [...line, id],
                        ),
                      )
                    }
                  >
                    → {i ? "A" : "B"}
                  </button>
                  <button
                    aria-label={"Remove " + name(id) + " from " + side}
                    onClick={() =>
                      replace(
                        i,
                        t.filter((p) => p !== id),
                      )
                    }
                  >
                    ×
                  </button>
                </div>
                {issue(id) && (
                  <div>
                    {issue(id)}
                    {issue(id) === "Review RSVP" && (
                      <>
                        <button onClick={() => allow([...only, id])}>
                          This game only
                        </button>
                        <button onClick={() => confirmPlayer(id)}>
                          Confirm and add
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
            <button
              aria-expanded={adding === i}
              onClick={() => {
                add(adding === i ? undefined : i);
                find("");
                create(false);
              }}
            >
              {adding === i ? "Close players" : "Add to " + side}
            </button>
            {adding === i &&
              (guest ? (
                <PlayerForm
                  event={event}
                  data={data}
                  initial={term}
                  close={() => create(false)}
                  save={async (command) => {
                    const id = await save(command);
                    if (id) include(id);
                    return id;
                  }}
                />
              ) : (
                <>
                  <label>
                    Find substitute
                    <input
                      type="search"
                      value={term}
                      onChange={(e) => find(e.target.value)}
                    />
                  </label>
                  {eligible.map(({ id, rank }) => (
                    <div className="item" key={id}>
                      {name(id)} ·{" "}
                      {rank === 0
                        ? "Resting · " +
                          teamName(
                            defaults.findIndex((team) => team.includes(id)),
                          )
                        : rank === 1
                          ? "Confirmed"
                          : "Other"}
                      {rank === 2 && !original ? (
                        <>
                          <button onClick={() => confirmPlayer(id)}>
                            Confirm and add
                          </button>
                          <button onClick={() => include(id, true)}>
                            This game only
                          </button>
                        </>
                      ) : (
                        <button onClick={() => include(id)}>
                          Add {name(id)}
                        </button>
                      )}
                    </div>
                  ))}
                  <button onClick={() => create(true)}>New guest</button>
                  <p>
                    Confirmation updates attendance even if you discard this
                    game.
                  </p>
                </>
              ))}
          </div>
        );
      })}
      <p aria-live="polite">{invalid}</p>
      <button
        className="action"
        disabled={
          !!invalid ||
          !!conflict ||
          changed ||
          (stale && accepted !== stamp) ||
          playing.some(issue)
        }
        onClick={record}
      >
        {original ? "Save correction" : "Save game"}
      </button>
      <button
        onClick={() => {
          if (confirm("Discard this draft?")) close();
        }}
      >
        Discard game
      </button>
    </div>
  );
}
