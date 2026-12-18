import { useState } from "react";
import { local, type Booking } from "./domain";
import {
  sizes,
  distribute,
  changeTeams,
  differences,
  type Play,
  type Roster,
  type Teams,
} from "./play";
import type { Submit } from "./usePlay";

export function TeamBuilder({
  event,
  play,
  roster: { pool, name, archived },
  submit,
}: {
  event: Booking;
  play: Play;
  roster: Roster;
  submit: Submit;
}) {
  const [target, size] = useState(String(event.target_team_size));
  const [count, number] = useState("");
  const [even, balance] = useState(false);
  const [preview, set] = useState<{
    teams: Teams;
    version: number;
    manual: boolean;
  }>();
  const [selected, pick] = useState("");
  const [error, report] = useState("");
  const [fallback, show] = useState("");
  const parts = sizes(
    pool.length,
    +target,
    count === "" ? undefined : +count,
    even,
  );
  const teams = preview?.teams ?? play.teams;
  const { added, removed, stale } = differences(teams, pool);
  const conflict = preview && preview.version !== play.revision;
  const valid =
    teams.length >= 2 &&
    teams.every((t) => t.length) &&
    !stale &&
    !archived.length;
  const lines = play.teams.map(
    (t, i) =>
      "Team " + (i + 1) + " (" + t.length + ") · " + t.map(name).join(", "),
  );
  const message = [
    event.title + " · " + local(event.starts_at).slice(0, 10),
    ...lines,
  ].join("\n");
  function edit(next: Teams, manual = true) {
    set({ teams: next, version: preview?.version ?? play.revision, manual });
    pick("");
    report("");
    show("");
  }
  function generate(random: boolean) {
    try {
      edit(
        distribute(
          pool,
          parts,
          random
            ? () => crypto.getRandomValues(new Uint32Array(1))[0]
            : undefined,
        ),
        !random,
      );
    } catch {
      report("Secure shuffle unavailable. Use manual setup.");
    }
  }
  async function share(native: boolean) {
    try {
      if (native) await navigator.share({ text: message });
      else await navigator.clipboard.writeText(message);
      report(native ? "" : "Teams copied.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") show(message);
    }
  }
  return (
    <section>
      <details>
        <summary>
          Team builder · {pool.length} eligible
          {play.teams.length && differences(play.teams, pool).stale
            ? " · Attendance changed"
            : ""}
          {preview ? " · Unsaved" : ""}
        </summary>
        <p>
          {play.revision ? "Saved revision " + play.revision : "No teams saved"}{" "}
          · Target {event.target_team_size}
        </p>
        {archived.map((p) => (
          <p key={p.id}>
            {name(p.id)} still has Yes. Restore in Stats or clear attendance
            above.
          </p>
        ))}
        {pool.length < 2 && (
          <button
            onClick={() =>
              document.getElementById("attendance")?.scrollIntoView()
            }
          >
            Confirm at least two players
          </button>
        )}
        <details>
          <summary>Distribution options</summary>
          <div className="time">
            <label>
              Target size
              <input
                type="number"
                min="1"
                value={target}
                onChange={(e) => size(e.target.value)}
              />
            </label>
            <label>
              Team count
              <input
                type="number"
                min="2"
                max={pool.length}
                placeholder="Auto"
                value={count}
                onChange={(e) => number(e.target.value)}
              />
            </label>
          </div>
          <label className="row">
            <input
              type="checkbox"
              checked={even || !!count}
              disabled={!!count}
              onChange={(e) => balance(e.target.checked)}
            />
            Even distribution
          </label>
          <p>Setting a count splits everyone evenly.</p>
        </details>
        {parts.length ? (
          <p>Next distribution · {parts.join(" / ")}</p>
        ) : (
          pool.length >= 2 && (
            <p>
              Use whole numbers, positive size and 2 to {pool.length} teams.
            </p>
          )
        )}
        <button disabled={!parts.length} onClick={() => generate(true)}>
          {teams.length ? "Reshuffle" : "Generate teams"}
        </button>
        <button disabled={!parts.length} onClick={() => generate(false)}>
          Manual setup
        </button>
        {error && <p role="status">{error}</p>}
        {teams.length > 0 && (
          <>
            <h3>
              {preview
                ? preview.manual
                  ? "Manual preview · unsaved"
                  : "Preview · unsaved"
                : "Saved teams"}
            </h3>
            {teams.some(
              (t) => t.length > +target || t.length <= +target / 2,
            ) && (
              <p role="status">
                Short or oversized team. Keep it, adjust manually or try even
                distribution.
              </p>
            )}
            {conflict && (
              <>
                <p role="alert">Shared teams changed. Latest saved teams</p>
                {lines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
                <button
                  onClick={() => set({ ...preview, version: play.revision })}
                >
                  Keep my preview
                </button>
              </>
            )}
            {removed.length > 0 && (
              <p>Unavailable · {removed.map(name).join(", ")}</p>
            )}
            {!!added.length && (
              <p>
                {preview ? "Unassigned" : "Newly eligible"} ({added.length}) ·{" "}
                {added.map(name).join(", ")}
              </p>
            )}
            {stale && (
              <button
                onClick={() =>
                  edit(teams.map((t) => t.filter((p) => pool.includes(p))))
                }
              >
                Reconcile changes
              </button>
            )}
            {teams.map((t, i) => (
              <div key={i} className="item">
                <h3>
                  Team {i + 1} ({t.length})
                </h3>
                {t.map((p) => (
                  <button
                    className="chip"
                    key={p}
                    aria-pressed={selected === p}
                    onClick={() => pick(selected === p ? "" : p)}
                  >
                    {name(p)}
                  </button>
                ))}
                {preview && !t.length && (
                  <button onClick={() => edit(teams.filter((_, j) => j !== i))}>
                    Remove empty team
                  </button>
                )}
              </div>
            ))}
            {preview &&
              added.map((p) => (
                <button key={p} onClick={() => pick(p)}>
                  Assign {name(p)}
                </button>
              ))}
            {selected && (
              <div className="item">
                <h3>{name(selected)}</h3>
                {teams.map(
                  (t, i) =>
                    !t.includes(selected) && (
                      <button
                        key={i}
                        onClick={() => edit(changeTeams(teams, selected, i))}
                      >
                        Move to {i + 1}
                      </button>
                    ),
                )}
                {teams.flat().includes(selected) && (
                  <>
                    <button
                      onClick={() =>
                        edit(
                          changeTeams([...teams, []], selected, teams.length),
                        )
                      }
                    >
                      New team
                    </button>
                    <button
                      onClick={() => edit(changeTeams(teams, selected, -1))}
                    >
                      Unassign
                    </button>
                    <label>
                      Swap with
                      <select
                        value=""
                        onChange={(e) =>
                          edit(changeTeams(teams, selected, e.target.value))
                        }
                      >
                        <option value="" disabled>
                          Choose player
                        </option>
                        {teams
                          .flat()
                          .filter((p) => p !== selected)
                          .map((p) => (
                            <option key={p} value={p}>
                              {name(p)}
                            </option>
                          ))}
                      </select>
                    </label>
                  </>
                )}
              </div>
            )}
            {preview ? (
              <>
                <button
                  className="action"
                  disabled={!valid || !!conflict}
                  onClick={() =>
                    submit(
                      { op: "teams", teams, version: preview.version },
                      () => {
                        set(undefined);
                        pick("");
                        report("Teams saved.");
                      },
                    )
                  }
                >
                  Save teams
                </button>
                <button
                  onClick={() => {
                    set(undefined);
                    pick("");
                  }}
                >
                  Discard preview
                </button>
              </>
            ) : (
              valid && (
                <>
                  <button onClick={() => share(false)}>Copy teams</button>
                  {"share" in navigator && (
                    <button onClick={() => share(true)}>Share teams</button>
                  )}
                  {fallback === message && (
                    <label>
                      Copy for Messenger
                      <textarea
                        readOnly
                        rows={lines.length + 2}
                        value={message}
                        onFocus={(e) => e.target.select()}
                      />
                    </label>
                  )}
                </>
              )
            )}
          </>
        )}
      </details>
    </section>
  );
}
