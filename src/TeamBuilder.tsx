import { SectionTabs } from "./Precision";
import { useContext } from "react";
import { AccountIdentity, readDefaults } from "./preferences";
import "./teams.css";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  Lock,
  LockOpen,
  Minus,
  Plus,
  Shuffle,
  Undo2,
  Settings2,
  Check,
} from "lucide-react";
import { local, type Booking } from "./domain";
import {
  sizes,
  redraw,
  changeTeams,
  differences,
  teamName,
  type Locks,
  type Play,
  type Roster,
  type Teams,
} from "./play";
import type { Submit } from "./usePlay";

type Draft = {
  teams: Teams;
  version: number;
  locks: Locks;
  out: string[];
  dirty: boolean;
};
const unlocked: Locks = { players: [], teams: [] };
function toggle<T>(items: T[], id: T) {
  return items.includes(id) ? items.filter((v) => v !== id) : [...items, id];
}
function Step({
  label,
  value,
  set,
  min,
  auto,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  min: number;
  auto?: number;
}) {
  const n = value === "" ? (auto ?? min) : Number(value);
  return (
    <div className="step">
      <span>{label}</span>
      <button
        aria-label={"Decrease " + label}
        disabled={n <= min}
        onClick={() => set(String(n - 1))}
      >
        <Minus size={20} />
      </button>
      <input
        aria-label={label}
        type="number"
        min={min}
        placeholder={String(auto ?? "")}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <button
        aria-label={"Increase " + label}
        onClick={() => set(String(n + 1))}
      >
        <Plus size={20} />
      </button>
    </div>
  );
}

export function TeamBuilder({
  event,
  play,
  roster: { pool, name, archived },
  submit,
  pickup,
}: {
  event: Booking;
  play: Play;
  roster: Roster;
  submit: Submit;
  pickup?: (index: number) => Promise<boolean>;
}) {
  const [target, size] = useState(String(event.target_team_size));
  const [count, number] = useState("");
  const [even, balance] = useState(false);
  const { id } = useContext(AccountIdentity);
  const [manual, mode] = useState(
    () => readDefaults(id, event.id).generation === "manual",
  );
  const [settings, configure] = useState(false);
  const [stack, history] = useState<Draft[]>([]);
  const draft = stack.at(-1);
  const current: Draft = draft ?? {
    teams: play.teams,
    version: play.revision,
    locks: unlocked,
    out: [],
    dirty: false,
  };
  const { teams, locks, dirty } = current;
  const [selected, pick] = useState("");
  const [other, pair] = useState("");
  const [notice, report] = useState("");
  const [fallback, show] = useState("");
  const out = current.out.filter((id) => pool.includes(id));
  const eligible = pool.filter((id) => !out.includes(id));
  const parts = sizes(
    eligible.length,
    +target,
    count === "" ? undefined : +count,
    even,
  );
  const { added, removed, stale } = differences(teams, eligible);
  const conflict = current.version !== play.revision;
  const valid =
    teams.length >= 2 &&
    teams.every((t) => t.length) &&
    !stale &&
    !archived.length &&
    !out.length;
  const lines = play.teams.map(
    (t, i) => teamName(i) + " (" + t.length + ") · " + t.map(name).join(", "),
  );
  const message = [
    event.title + " · " + local(event.starts_at).slice(0, 10),
    ...lines,
  ].join("\n");
  const setup = settings || !teams.length;
  const assigned = teams.flat();
  const locked = (id: string) =>
    locks.players.includes(id) ||
    locks.teams.some((i) => teams[i]?.includes(id));
  const board = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const measure = () => {
      if (!el.clientWidth) return;
      const width =
        (el.clientWidth -
          parseFloat(getComputedStyle(el).columnGap) * (teams.length - 1)) /
        teams.length;
      el.classList.add("measuring");
      const fits =
        teams.length <= 3 &&
        Array.from(el.querySelectorAll(".team-name,.team-title")).every(
          (node) => node.scrollWidth <= width - 8,
        );
      el.classList.remove("measuring");
      el.classList.toggle("compact", fits);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    void document.fonts.ready.then(measure);
    return () => observer.disconnect();
  }, [teams, name, setup, locks]);
  function reset() {
    pick("");
    pair("");
    report("");
    show("");
  }
  function apply(patch: Partial<Draft>) {
    history((prev) => [...prev.slice(-39), { ...current, ...patch }]);
    reset();
  }
  function edit(next: Teams, extra: Partial<Draft> = {}) {
    apply({ teams: next, dirty: true, ...extra });
  }
  function generate(random: boolean) {
    try {
      const next = redraw(
        eligible,
        parts,
        teams,
        locks,
        random
          ? () => crypto.getRandomValues(new Uint32Array(1))[0]
          : undefined,
      );
      edit(next);
      configure(false);
    } catch (err) {
      report(
        err instanceof Error && err.message.startsWith("Unlock")
          ? err.message
          : "Unable to shuffle. Check the draw or use manual setup.",
      );
    }
  }
  function exclude(id: string) {
    const next = toggle(out, id);
    apply({
      out: next,
      teams: teams.map((t) => t.filter((p) => p !== id)),
      dirty: dirty || !!teams.length,
    });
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
  const attendance = "/runs/" + event.id + "?tab=Attendance";
  const games = "/runs/" + event.id + "?tab=Games";
  const undo = (
    <button
      disabled={!stack.length}
      onClick={() => {
        history(stack.slice(0, -1));
        reset();
      }}
    >
      <Undo2 size={19} /> Undo
    </button>
  );
  return (
    <div className="generator">
      {archived.map((p) => (
        <p key={p.id}>{name(p.id)} · Restore in Players or clear their RSVP.</p>
      ))}
      {!!out.length && (
        <div>
          <p>Excluded from preview · Return before saving</p>
          {out.map((id) => (
            <button key={id} onClick={() => exclude(id)}>
              Return {name(id)}
            </button>
          ))}
        </div>
      )}
      {setup ? (
        <div className="draw-setup">
          <div className="row">
            <h2>Build teams</h2>
            {!!teams.length && (
              <button onClick={() => configure(false)}>Back to teams</button>
            )}
          </div>
          <p className="pool-total">
            <b>{eligible.length}</b> eligible players
          </p>
          <SectionTabs className="draw-modes">
            {["Random", "Manual"].map((v, i) => (
              <button
                key={v}
                aria-pressed={manual === !!i}
                onClick={() => mode(!!i)}
              >
                {v} {manual === !!i && <Check size={18} />}
              </button>
            ))}
          </SectionTabs>
          <Step label="Players per team" min={1} value={target} set={size} />
          <Step
            label="Team count"
            min={2}
            value={count}
            auto={parts.length}
            set={number}
          />
          {count ? (
            <button onClick={() => number("")}>
              Auto count · currently split evenly
            </button>
          ) : (
            <label className="even">
              <input
                type="checkbox"
                checked={even}
                onChange={(e) => balance(e.target.checked)}
              />{" "}
              Even distribution
            </label>
          )}
          {parts.length ? (
            <>
              <h3>Preview</h3>
              <div className="sizes">
                {parts.map((n, i) => (
                  <div key={i}>
                    <b>{n}</b>
                    {teamName(i)}
                  </div>
                ))}
              </div>
              {parts.some((n) => n < +target) && (
                <p className="caption">
                  Short teams can borrow a player for one game.
                </p>
              )}
              {manual && (
                <p className="caption">
                  Start in roster order, then move or swap players.
                </p>
              )}
            </>
          ) : (
            <p role="status">
              {eligible.length < 2
                ? "Confirm at least two players."
                : "Choose a positive whole size and 2 to " +
                  eligible.length +
                  " teams."}
            </p>
          )}
          <button
            className="action"
            disabled={!parts.length}
            onClick={() => generate(!manual)}
          >
            {manual ? "Manual setup" : "Generate teams"}
          </button>
          <details>
            <summary>
              Player pool · {eligible.length} of {pool.length}
            </summary>
            <p className="caption">
              Exclude for this preview only. Shared teams require everyone
              going.
            </p>
            {pool.map((id) => (
              <label className="pool-row" key={id}>
                {name(id)}
                <input
                  type="checkbox"
                  disabled={locked(id)}
                  checked={!out.includes(id)}
                  onChange={() => exclude(id)}
                />
              </label>
            ))}
          </details>
          {!!stack.length && undo}
        </div>
      ) : (
        <>
          <div className="row">
            <h2>
              {eligible.length} players &nbsp; / &nbsp; {target}v{target}
            </h2>
            <button
              aria-label="Distribution options"
              onClick={() => {
                configure(true);
                reset();
              }}
            >
              <Settings2 />
            </button>
          </div>
          <div className="row draw-tools">
            {undo}
            <button disabled={!parts.length} onClick={() => generate(true)}>
              <Shuffle size={19} /> Reshuffle
            </button>
          </div>
          <div className="draw-status">
            {dirty || conflict
              ? "Preview · unsaved"
              : "Saved revision " + play.revision}
          </div>
          {conflict && (
            <div role="alert">
              <b>Shared teams changed. Latest saved teams</b>
              {lines.map((l) => (
                <p key={l}>{l}</p>
              ))}
              <button
                onClick={() => apply({ version: play.revision, dirty: true })}
              >
                Keep my preview
              </button>
            </div>
          )}
          {!!removed.length && (
            <p>Unavailable · {removed.map(name).join(", ")}</p>
          )}
          {!!added.length && (
            <p>
              {dirty ? "Unassigned" : "Newly eligible"} ·{" "}
              {added.map(name).join(", ")}
            </p>
          )}
          {stale && (
            <button
              onClick={() =>
                edit(
                  teams.map((t) => t.filter((id) => eligible.includes(id))),
                  {
                    locks: {
                      players: locks.players.filter((id) =>
                        eligible.includes(id),
                      ),
                      teams: locks.teams.filter((i) =>
                        teams[i].every((id) => eligible.includes(id)),
                      ),
                    },
                  },
                )
              }
            >
              Reconcile changes
            </button>
          )}
          {dirty &&
            added.map((id) => (
              <button
                key={id}
                onClick={() => {
                  reset();
                  pick(id);
                }}
              >
                Assign {name(id)}
              </button>
            ))}
          <div
            className="team-grid"
            ref={board}
            style={{ "--columns": teams.length } as React.CSSProperties}
          >
            {teams.map((team, i) => (
              <div key={i} className="squad">
                <button
                  className="team-title"
                  aria-label={
                    (locks.teams.includes(i) ? "Unlock " : "Lock ") +
                    teamName(i)
                  }
                  onClick={() =>
                    apply({
                      locks: { ...locks, teams: toggle(locks.teams, i) },
                    })
                  }
                >
                  {teamName(i)}
                  {locks.teams.includes(i) ? (
                    <Lock size={16} />
                  ) : (
                    <LockOpen size={15} />
                  )}
                </button>
                {team.map((id) => (
                  <button
                    className="team-player"
                    key={id}
                    aria-pressed={selected === id || other === id}
                    onClick={() => {
                      if (id === selected) {
                        reset();
                        return;
                      }
                      if (
                        selected &&
                        assigned.includes(selected) &&
                        !locked(selected) &&
                        !locked(id)
                      ) {
                        pair(id);
                        return;
                      }
                      reset();
                      pick(id);
                    }}
                  >
                    <span className="team-name">
                      {name(id)}
                      {locks.players.includes(id) && (
                        <Lock size={13} aria-label="Locked" />
                      )}
                    </span>
                  </button>
                ))}
                {!team.length && (
                  <button
                    disabled={!!locks.teams.length}
                    onClick={() => edit(teams.filter((_, j) => j !== i))}
                  >
                    Remove empty team
                  </button>
                )}
                {team.length > 0 &&
                  team.length < +target &&
                  (dirty ||
                  !valid ||
                  conflict ||
                  event.status === "cancelled" ? (
                    <span className="pickup hint">+ Pickup</span>
                  ) : pickup ? (
                    <button
                      className="pickup"
                      aria-label={"Pickup for " + teamName(i)}
                      onClick={async () => {
                        if (!(await pickup(i)))
                          report(
                            "Teams could not be opened. Review the latest draw.",
                          );
                      }}
                    >
                      + Pickup
                    </button>
                  ) : (
                    <Link className="text-link pickup" to={games}>
                      View draft
                    </Link>
                  ))}
              </div>
            ))}
          </div>
          {teams.some((t) => t.length > +target || t.length <= +target / 2) && (
            <p role="status">
              Short or oversized team. Keep it, edit or split evenly.
            </p>
          )}
          {selected ? (
            <div className="edit-team">
              {other ? (
                <>
                  <p>
                    Swap {name(selected)} and {name(other)}?
                  </p>
                  <div className="row">
                    <button onClick={reset}>Cancel</button>
                    <button
                      className="action"
                      onClick={() => edit(changeTeams(teams, selected, other))}
                    >
                      Swap
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="row">
                    <b>{name(selected)}</b>
                    <button onClick={reset}>Cancel</button>
                  </div>
                  {assigned.includes(selected) && (
                    <button
                      onClick={() =>
                        apply({
                          locks: {
                            ...locks,
                            players: toggle(locks.players, selected),
                          },
                        })
                      }
                    >
                      {locks.players.includes(selected)
                        ? "Unlock player"
                        : "Lock player"}
                    </button>
                  )}
                  {locked(selected) ? (
                    <p>Unlock the player and their team to edit.</p>
                  ) : (
                    <>
                      {teams.map(
                        (t, i) =>
                          !t.includes(selected) &&
                          !locks.teams.includes(i) && (
                            <button
                              key={i}
                              onClick={() =>
                                edit(changeTeams(teams, selected, i))
                              }
                            >
                              Move to {teamName(i)}
                            </button>
                          ),
                      )}
                      <button
                        onClick={() =>
                          edit(
                            changeTeams([...teams, []], selected, teams.length),
                          )
                        }
                      >
                        New team
                      </button>
                      {assigned.includes(selected) && (
                        <>
                          <button
                            onClick={() =>
                              edit(changeTeams(teams, selected, -1))
                            }
                          >
                            Unassign
                          </button>
                          <button onClick={() => exclude(selected)}>
                            Exclude temporarily
                          </button>
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          ) : (
            <p className="caption">
              Tap a player to move or lock. Tap two to swap.
            </p>
          )}
          {teams.some((t) => t.length < +target) && (
            <p className="caption">
              {dirty
                ? "Save teams to add a pickup for one game."
                : "Pickups only change the game lineup."}
            </p>
          )}
          {dirty || conflict ? (
            <>
              <button
                className="action"
                disabled={!valid || conflict}
                onClick={() =>
                  submit(
                    { op: "teams", teams, version: current.version },
                    () => {
                      history([]);
                      reset();
                      report("Teams saved.");
                    },
                  )
                }
              >
                Save teams
              </button>
              <button
                onClick={() => {
                  history([]);
                  reset();
                }}
              >
                Discard preview
              </button>
            </>
          ) : (
            valid &&
            !conflict && (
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
      {notice && <p role="status">{notice}</p>}
      <Link className="text-link" to={attendance}>
        Manage attendance
      </Link>
    </div>
  );
}
