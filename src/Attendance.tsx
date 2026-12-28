import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { search, type Attendance, type Snapshot, type Player } from "./domain";
import { Identity, PlayerForm } from "./Players";
import type { Screen } from "./useRuns";

type Response = Attendance["status"];
export const labels = {
  yes: "Going",
  maybe: "Maybe",
  no: "Out",
  pending: "No response",
};
const keys = Object.keys(labels) as Response[];
export function groupPlayers(data: Snapshot, event: string) {
  const responses = new Map(
    data.attendance
      .filter((a) => a.event_id === event)
      .map((a) => [a.player_id, a.status]),
  );
  const groups: Record<Response, Player[]> = {
    yes: [],
    maybe: [],
    no: [],
    pending: [],
  };
  for (const p of search(data.players, "", true)) {
    const status = responses.get(p.id) ?? "pending";
    if (
      status !== "pending" ||
      (!p.archived_at && (p.roster_type === "regular" || responses.has(p.id)))
    )
      groups[status].push(p);
  }
  return groups;
}

export function AttendancePanel(
  props: Screen & {
    event: string;
    filter: string | null;
    counts?: Map<string, number>;
  },
) {
  const { event, filter, counts, data, save } = props;
  const groups = groupPlayers(data, event);
  const [opened, setOpen] = useState<Response[]>([
    keys.find((k) => k === filter) ?? "yes",
  ]);
  const [adding, add] = useState(filter === "add");
  const [filtering, filterRoster] = useState(false);
  const [term, find] = useState("");
  const [creating, create] = useState(false);
  const [selected, select] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const replies = new Map(
    data.attendance
      .filter((a) => a.event_id === event)
      .map((a) => [a.player_id, a]),
  );
  const candidates = search(data.players, "").filter(
    (p) => replies.get(p.id)?.status !== "yes",
  );
  const visible = search(candidates, term);
  const previous = data.events
    .filter((e) => e.id !== event && e.status === "completed")
    .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))
    .slice(0, 3);
  const recent = new Set(
    data.attendance
      .filter(
        (a) => a.status === "yes" && previous.some((e) => e.id === a.event_id),
      )
      .map((a) => a.player_id),
  );
  const recentPlayers = visible.filter((p) => recent.has(p.id));
  const others = visible.filter((p) => !recent.has(p.id));
  const chosen = candidates.filter((p) => selected.includes(p.id));
  function change(p: Player, status: Response) {
    return save({
      op: "rsvp",
      event_id: event,
      id: p.id,
      version: replies.get(p.id)?.version ?? 0,
      status,
    });
  }
  function close() {
    add(false);
    create(false);
    filterRoster(false);
    find("");
    select([]);
    setNotice("");
    setOpen(["yes"]);
  }
  async function batch() {
    if (lock.current) return;
    lock.current = true;
    try {
      let saved = 0;
      for (const p of chosen) {
        if (!mounted.current) return;
        if (!(await change(p, "yes"))) {
          setNotice(
            saved +
              " of " +
              chosen.length +
              " confirmed. Review remaining selections before retrying.",
          );
          return;
        }
        saved++;
        select((ids) => ids.filter((id) => id !== p.id));
      }
      close();
    } finally {
      lock.current = false;
    }
  }
  const identity = (p: Player) => (
    <Identity player={p} players={data.players} />
  );
  const played = search(data.players, "", true).filter((p) =>
    counts?.has(p.id),
  );
  const missing = groups.yes.filter((p) => !counts?.has(p.id));
  return (
    <div className="attend">
      {adding ? (
        <div className="add-sheet">
          <div className="row">
            <h2>Add players</h2>
            <button onClick={close} aria-label="Close player selection">
              <X />
            </button>
          </div>
          {creating ? (
            <PlayerForm
              {...props}
              initial={term}
              close={() => {
                create(false);
                find("");
              }}
            />
          ) : (
            <>
              <label className="sr-only" htmlFor="find">
                Find player
              </label>
              <input
                type="search"
                id="find"
                placeholder="Search players"
                value={term}
                onChange={(e) => find(e.target.value)}
              />
              <button onClick={() => create(true)}>
                + Create player or guest
                {term.trim() ? " “" + term.trim() + "”" : ""}
              </button>
              {notice && <p role="alert">{notice}</p>}
              <div className="choices">
                {!visible.length && <p>No matching players.</p>}
                {[recentPlayers, others].map(
                  (pool, i) =>
                    pool.length > 0 && (
                      <div key={i}>
                        <h3>
                          {i === 0 ? "Recent players" : "Available players"}
                        </h3>
                        {pool.map((p) => (
                          <label className="person" key={p.id}>
                            {identity(p)}
                            <input
                              type="checkbox"
                              checked={selected.includes(p.id)}
                              onChange={() =>
                                select((ids) =>
                                  ids.includes(p.id)
                                    ? ids.filter((id) => id !== p.id)
                                    : [...ids, p.id],
                                )
                              }
                            />
                          </label>
                        ))}
                      </div>
                    ),
                )}
              </div>
              <button
                className="action"
                disabled={!chosen.length}
                onClick={batch}
              >
                Add {chosen.length} {chosen.length === 1 ? "player" : "players"}{" "}
                →
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          {counts && filter === null && (
            <>
              <h2>Participation</h2>
              <p>From recorded games</p>
              <h3>Played · {played.length}</h3>
              {played.map((p) => (
                <div key={p.id} className="person">
                  {identity(p)}
                  <b>
                    {counts.get(p.id)}{" "}
                    {counts.get(p.id) === 1 ? "game" : "games"}
                  </b>
                </div>
              ))}
              {missing.length > 0 && (
                <>
                  <h3>No games recorded</h3>
                  {missing.map((p) => (
                    <p key={p.id}>{identity(p)}</p>
                  ))}
                </>
              )}
            </>
          )}
          <div className="row">
            <button
              aria-label="Search attendance"
              aria-expanded={filtering}
              onClick={() => {
                find("");
                filterRoster(!filtering);
              }}
            >
              <Search size={20} />
            </button>
            <button
              onClick={() => {
                find("");
                add(true);
              }}
            >
              + Add players
            </button>
          </div>
          {filtering && (
            <input
              type="search"
              aria-label="Filter responses"
              placeholder="Filter responses"
              value={term}
              onChange={(e) => find(e.target.value)}
            />
          )}
          {keys.map((k) => (
            <div key={k}>
              <button
                className="group-toggle"
                aria-expanded={!!term || opened.includes(k)}
                onClick={() =>
                  setOpen((old) =>
                    old.includes(k) ? old.filter((i) => i !== k) : [...old, k],
                  )
                }
              >
                {labels[k]} ·{" "}
                {term ? search(groups[k], term, true).length : groups[k].length}
                <ChevronDown size={18} />
              </button>
              {(term || opened.includes(k)) &&
                search(groups[k], term, true).map((p) => (
                  <div className="person" key={p.id}>
                    {identity(p)}
                    <select
                      aria-label={"Response for " + p.display_name}
                      value={k}
                      onChange={(e) => {
                        const next = e.target.value as Response;
                        setOpen((old) => [...new Set([...old, next])]);
                        void change(p, next).then((id) => {
                          if (!id) setOpen(keys);
                        });
                      }}
                    >
                      {keys.map((s) => (
                        <option
                          key={s}
                          value={s}
                          disabled={!!p.archived_at && s === "yes"}
                        >
                          {labels[s]}
                        </option>
                      ))}
                    </select>
                    {k === "yes" && (
                      <button
                        aria-label={p.display_name + " Remove"}
                        onClick={() => change(p, "pending")}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                ))}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
