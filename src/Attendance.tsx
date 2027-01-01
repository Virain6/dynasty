import { useState, useEffect, useRef } from "react";
import { Check, CircleHelp, X, ChevronDown, Ellipsis } from "lucide-react";
import { type Attendance, type Player, type Snapshot, search } from "./domain";
import { Identity } from "./Players";
import { useStats } from "./stats/useStats";
import { completed } from "./context";
import { dayLabel, Panel } from "./BookingSheets";
import { stamp } from "./booking";
import { Warning } from "./Precision";
import type { Screen } from "./useRuns";
type Response = Attendance["status"];
type Value = Response | "remove";
export const labels = {
  yes: "Going",
  maybe: "Maybe",
  no: "Out",
  pending: "No response",
};
export const keys = Object.keys(labels) as Response[];
export function groupPlayers(data: Snapshot, event: string) {
  const replies = new Map(
    data.attendance
      .filter((a) => a.event_id === event && !a.removed_at)
      .map((a) => [a.player_id, a.status]),
  );
  const groups: Record<Response, Player[]> = {
    yes: [],
    no: [],
    maybe: [],
    pending: [],
  };
  for (const p of search(data.players, "", true)) {
    const key = replies.get(p.id);
    if (key) groups[key].push(p);
  }
  return groups;
}
type Prior = { id: string; status: Value; version: number };
type NewPlayer = { name: string; guest: boolean; key: string };
type Props = Screen & {
  event: string;
  filter: string | null;
  counts?: Map<string, number>;
  leave: () => void;
};
export function AttendancePanel(props: Props) {
  const { event, filter, counts, data, save } = props;
  const [adding, add] = useState(filter === "add"),
    [term, find] = useState(""),
    [bulk, multi] = useState(false),
    [selected, select] = useState<string[]>([]),
    [news, stage] = useState<NewPlayer[]>([]),
    [status, setStatus] = useState<Response>("yes");
  const [notice, report] = useState(""),
    [undo, remember] = useState<Prior[]>([]),
    [menu, open] = useState(""),
    [expanded, expand] = useState(false),
    [busy, work] = useState(false);
  const lock = useRef(false),
    mounted = useRef(true),
    timer = useRef(0);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    if (!undo.length) return;
    const id = window.setTimeout(() => {
      remember([]);
      report("");
    }, 10000);
    return () => clearTimeout(id);
  }, [undo]);
  useEffect(() => {
    if (filter === "add") add(true);
  }, [filter]);
  const replies = new Map(
    data.attendance
      .filter((a) => a.event_id === event)
      .map((a) => [a.player_id, a]),
  );
  const present = (id: string) =>
    replies.has(id) && !replies.get(id)?.removed_at;
  const roster = search(data.players, "", true).filter((p) => present(p.id));
  const visible = search(roster, term, true).filter(
    (p) => !filter || replies.get(p.id)?.status === filter,
  );
  const available = search(data.players, "").filter((p) => !present(p.id));
  const { league, error, retry } = useStats(data, "All Time", "", "", adding);
  const history = completed(
    data.events.filter((e) => e.id !== event),
    Date.now(),
  );
  const played = new Set<string>(),
    frequency = new Map<string, Set<string>>(),
    past = new Set(history.map((e) => e.id));
  for (const g of league?.games ?? [])
    if (past.has(g.event_id))
      for (const id of [...g.a, ...g.b]) {
        if (g.event_id === history[0]?.id) played.add(id);
        const runs = frequency.get(id) ?? new Set<string>();
        runs.add(g.event_id);
        frequency.set(id, runs);
      }
  const recent = available.filter((p) => played.has(p.id));
  const others = search(available, term).filter((p) => !played.has(p.id));
  const toggle = (id: string) =>
    select((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );
  const identity = (p: Player) => (
    <Identity player={p} players={data.players} />
  );
  const choice = (p: Player) => (
    <label className="pick-person" key={p.id}>
      <input
        type="checkbox"
        checked={selected.includes(p.id)}
        onChange={() => toggle(p.id)}
      />
      {identity(p)}
    </label>
  );
  const total = selected.length + news.length;
  function end() {
    open("");
    multi(false);
    select([]);
    stage([]);
    if (adding) {
      add(false);
      find("");
      props.leave();
    }
  }
  async function apply(value: Value, ids = selected, reverse = false) {
    if (lock.current) return;
    lock.current = true;
    work(true);
    open("");
    report("");
    const prior: Prior[] = [];
    const queue: Prior[] = reverse
      ? undo
      : ids.map((id) => ({
          id,
          status: value,
          version: replies.get(id)?.version ?? 0,
        }));
    let skipped = 0;
    const anchor = window.scrollY;
    try {
      for (const item of queue) {
        if (!mounted.current) return;
        const { id, status, version } = item,
          row = replies.get(id);
        if (
          (row?.version ?? 0) !== version ||
          (!reverse && adding === present(id)) ||
          (status === "yes" &&
            data.players.find((p) => p.id === id)?.archived_at)
        ) {
          skipped++;
          continue;
        }
        const result = await save(
          status === "remove"
            ? { op: "remove", id, event_id: event, version }
            : { op: "rsvp", id, event_id: event, version, status },
        );
        if (!result) {
          if (reverse) {
            skipped++;
            continue;
          }
          report(
            prior.length +
              " of " +
              (queue.length + news.length) +
              " saved. Review remaining selections before retrying.",
          );
          return;
        }
        prior.push({
          id,
          version: version + 1,
          status: row && !row.removed_at ? row.status : "remove",
        });
        select((old) => old.filter((x) => x !== id));
      }
      if (adding && !reverse)
        for (const p of news) {
          if (!mounted.current) return;
          const id = await save({
            op: "player",
            version: 0,
            event_id: event,
            display_name: p.name,
            roster_type: p.guest ? "guest" : "regular",
            response: status,
            archived: false,
          });
          if (!id) {
            report(
              prior.length +
                " of " +
                (queue.length + news.length) +
                " saved. Check remaining players and retry.",
            );
            return;
          }
          prior.push({ id, status: "remove", version: 1 });
          stage((rows) => rows.filter((r) => r.key !== p.key));
        }
      if (!skipped || reverse) end();
      report(
        skipped
          ? prior.length +
              " updated · " +
              skipped +
              " skipped. Check for newer responses."
          : reverse
            ? "Update undone"
            : prior.length + " updated",
      );
    } finally {
      if (mounted.current) {
        remember(reverse ? [] : prior);
        work(false);
        if (!adding) requestAnimationFrame(() => window.scrollTo(0, anchor));
      }
      lock.current = false;
    }
  }
  const toast = notice && (
    <div className="row attendance-toast" role="status">
      {notice}
      {undo.length > 0 && (
        <button onClick={() => apply("pending", [], true)}>Undo</button>
      )}
    </div>
  );
  const options = menu && (
    <Panel title={menu} close={() => open("")}>
      {menu === "Set attendance" ? (
        keys.map((k) => (
          <button
            key={k}
            className="pick"
            aria-pressed={status === k}
            onClick={() => {
              setStatus(k);
              open("");
            }}
          >
            {labels[k]}
          </button>
        ))
      ) : (
        <>
          <button className="pick" onClick={() => apply("pending")}>
            Reset to no response
          </button>
          <button className="pick danger" onClick={() => apply("remove")}>
            Remove from run
          </button>
        </>
      )}
    </Panel>
  );
  if (adding) {
    const e = data.events.find((e) => e.id === event)!;
    const name = term.trim(),
      normalize = (s: string) =>
        s
          .toLowerCase()
          .normalize("NFD")
          .replace(/[^\p{L}\p{N}]/gu, "");
    const matches = data.players.filter(
      (p) =>
        name &&
        (normalize(p.display_name).includes(normalize(name)) ||
          normalize(name).includes(normalize(p.display_name)) ||
          normalize(p.display_name.split(" ")[0]) ===
            normalize(name.split(" ")[0]) ||
          (normalize(name).length >= 4 &&
            normalize(name).slice(0, 4) ===
              normalize(p.display_name).slice(0, 4))),
    );
    function queue(guest: boolean) {
      if (!name) return;
      if (
        (matches.some((p) => normalize(p.display_name) === normalize(name)) ||
          news.some((p) => normalize(p.name) === normalize(name))) &&
        !confirm("This name is already on the roster. Create another player?")
      )
        return;
      stage((old) => [...old, { name, guest, key: crypto.randomUUID() }]);
      find("");
    }
    return (
      <div className="player-picker">
        <div className="row">
          <button aria-label="Close player selection" onClick={end}>
            ‹ Attendance
          </button>
          <button onClick={end}>Cancel</button>
        </div>
        <h1>Add players</h1>
        <p>
          {dayLabel(stamp(e.starts_at).date, false)} · {e.location || e.title}
        </p>
        <input
          type="search"
          aria-label="Find player"
          placeholder="Search players"
          value={term}
          onChange={(e) => find(e.target.value)}
        />
        {error && (
          <p>
            Suggestions unavailable. <button onClick={retry}>Retry</button>
          </p>
        )}
        {name && (
          <>
            {matches.length > 0 && (
              <Warning>
                Similar names ·{" "}
                {matches
                  .map(
                    (p) => p.display_name + (present(p.id) ? " (on run)" : ""),
                  )
                  .join(", ")}
                . Check before creating another player.
              </Warning>
            )}
            <button className="pick" onClick={() => queue(true)}>
              Add {name} as guest
            </button>
            <button className="pick" onClick={() => queue(false)}>
              Create permanent player
            </button>
          </>
        )}
        {news.map((n) => (
          <button
            key={n.key}
            className="pick"
            onClick={() => stage((old) => old.filter((v) => v.key !== n.key))}
          >
            {n.name} · {n.guest ? "Guest" : "Regular"} <X />
          </button>
        ))}
        {!name && played.size > 0 && (
          <>
            <h3>Suggested roster</h3>
            <div className="row">
              <h2>Last run</h2>
              <button
                disabled={!recent.length}
                onClick={() =>
                  select((ids) => [
                    ...new Set([...ids, ...recent.map((p) => p.id)]),
                  ])
                }
              >
                Select all {recent.length}
              </button>
            </div>
            <p>
              {played.size} played · {[...played].filter(present).length}{" "}
              already on this run · {recent.length} available
            </p>
            <button
              className="pick"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              Review returning players
              <ChevronDown />
            </button>
          </>
        )}
        {(expanded || name) && search(recent, term).map(choice)}
        {[true, false].map((frequent) => {
          const list = others.filter(
            (p) => (frequency.get(p.id)?.size ?? 0) >= 2 === frequent,
          );
          return (
            list.length > 0 && (
              <div key={String(frequent)}>
                <h3>{frequent ? "Frequent players" : "All players"}</h3>
                {list.map(choice)}
              </div>
            )
          );
        })}
        <div className="p4-foot">
          {toast}
          <div className="row">
            {total} selected
            <button onClick={() => open("Set attendance")}>
              {labels[status]}
              <ChevronDown size={16} />
            </button>
          </div>
          <button
            className="action"
            disabled={!total || busy}
            onClick={() => apply(status)}
          >
            Add {total} as {labels[status]}
          </button>
        </div>
        {options}
      </div>
    );
  }
  return (
    <div className="attend">
      {counts && !filter && (
        <>
          <h2>Participation</h2>
          <p>Played · {counts.size}</p>
          {search(data.players, "", true)
            .filter((p) => counts.has(p.id))
            .map((p) => (
              <div key={p.id} className="row">
                {identity(p)}
                <b>{counts.get(p.id)} games</b>
              </div>
            ))}
          <h3>No games recorded</h3>
          {roster
            .filter((p) => !counts.has(p.id))
            .map((p) => (
              <p key={p.id}>{identity(p)}</p>
            ))}
          <h2>RSVPs</h2>
        </>
      )}
      <div className="row">
        <input
          type="search"
          aria-label="Search attendance"
          placeholder="Search players"
          value={term}
          onChange={(e) => find(e.target.value)}
        />
        <button onClick={() => (bulk ? end() : multi(true))}>
          {bulk ? "Cancel" : "Select"}
        </button>
      </div>
      {bulk ? (
        <button
          onClick={() =>
            select((old) => [...new Set([...old, ...visible.map((p) => p.id)])])
          }
        >
          Select visible ({visible.length})
        </button>
      ) : (
        <div className="response-row">
          <span>Player</span>
          <span>Going</span>
          <span>Maybe</span>
          <span>Out</span>
        </div>
      )}
      {!visible.length && (
        <p>
          {roster.length
            ? "No matching responses."
            : "Add players to start attendance."}
        </p>
      )}
      {visible.map((p) =>
        bulk ? (
          <label key={p.id} className="pick-person">
            <input
              type="checkbox"
              checked={selected.includes(p.id)}
              onChange={() => toggle(p.id)}
            />
            {identity(p)} · {labels[replies.get(p.id)!.status]}
          </label>
        ) : (
          <div
            key={p.id}
            className="response-row"
            onPointerDown={(ev) => {
              if (ev.button !== 0) return;
              timer.current = window.setTimeout(() => {
                multi(true);
                select([p.id]);
              }, 550);
            }}
            onPointerUp={() => clearTimeout(timer.current)}
            onPointerLeave={() => clearTimeout(timer.current)}
            onPointerCancel={() => clearTimeout(timer.current)}
            onContextMenu={(e) => e.preventDefault()}
          >
            {identity(p)}
            {[Check, CircleHelp, X].map((Icon, i) => {
              const k = keys[i],
                on = replies.get(p.id)?.status === k;
              return (
                <button
                  key={k}
                  aria-label={p.display_name + " · " + labels[k]}
                  aria-pressed={on}
                  disabled={busy || (k === "yes" && !!p.archived_at && !on)}
                  onClick={() => apply(on ? "pending" : k, [p.id])}
                >
                  <Icon size={24} />
                </button>
              );
            })}
          </div>
        ),
      )}
      <div className="p4-foot">
        {toast}
        {bulk ? (
          <>
            <small>{selected.length} selected</small>
            <div className="row">
              {keys.slice(0, 3).map((k) => (
                <button
                  key={k}
                  disabled={!selected.length || busy}
                  onClick={() => apply(k)}
                >
                  {labels[k]}
                </button>
              ))}
              <button
                disabled={!selected.length || busy}
                aria-label="More actions"
                onClick={() => open("Selected players")}
              >
                <Ellipsis />
              </button>
            </div>
          </>
        ) : (
          <button
            className="action"
            onClick={() => {
              add(true);
              find("");
              report("");
              remember([]);
              window.scrollTo(0, 0);
            }}
          >
            Add players →
          </button>
        )}
      </div>
      {options}
    </div>
  );
}
