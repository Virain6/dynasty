import { Link, useParams } from "react-router";
import { useTabValue } from "./Navigation";
import { lazy, Suspense, useState } from "react";
import { search, type Player } from "./domain";
import type { Screen } from "./useRuns";

export function Identity({
  player: p,
  players,
}: {
  player: Player;
  players: Player[];
}) {
  const duplicate = players.some(
    (other) =>
      other.id !== p.id &&
      other.display_name.toLowerCase() === p.display_name.toLowerCase(),
  );
  return (
    <span>
      {p.display_name}
      {p.roster_type === "guest" ? " · Guest" : ""}
      {duplicate ? " · " + p.id.slice(0, 6) : ""}
      {p.archived_at ? " · Archived" : ""}
    </span>
  );
}
export function PlayerForm({
  data,
  save,
  player,
  event,
  initial = "",
  close,
}: Screen & {
  player?: Player;
  event?: string;
  initial?: string;
  close: () => void;
}) {
  const [base, setBase] = useState(player);
  const [name, setName] = useState(initial || player?.display_name || "");
  const [guest, setGuest] = useState(
    player ? player.roster_type === "guest" : !!event,
  );
  const duplicate = data.players.some(
    (p) =>
      p.id !== player?.id &&
      p.display_name.toLowerCase() === name.trim().toLowerCase(),
  );
  if (base && player && base.version !== player.version)
    return (
      <div role="alert">
        Latest name: {player.display_name}.{" "}
        {player.archived_at ? "Archived" : "Active"}.
        <button onClick={() => setBase(player)}>Review my changes</button>
        <button onClick={close}>Discard</button>
      </div>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          !name.trim() ||
          (duplicate &&
            !confirm("A player already has this name. Save anyway?"))
        )
          return;
        if (
          await save({
            op: "player",
            id: base?.id,
            version: base?.version ?? 0,
            display_name: name.trim(),
            roster_type: guest ? "guest" : "regular",
            archived: !!base?.archived_at,
            event_id: event,
          })
        )
          close();
      }}
    >
      <label>
        Player name
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {duplicate && <p role="status">This name is already on the roster.</p>}
      <label className="row">
        <input
          type="checkbox"
          checked={guest}
          onChange={(e) => setGuest(e.target.checked)}
        />{" "}
        Guest
      </label>
      <div className="row">
        <button className="action" disabled={!name.trim()}>
          {event ? "Create and confirm" : "Save player"}
        </button>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
const DirectoryProfile = lazy(() =>
  import("./stats/Stats").then((module) => ({
    default: module.DirectoryProfile,
  })),
);
export function Roster(props: Screen & { blocked: boolean }) {
  const { player } = useParams();
  const { data, save } = props;
  const [term, setTerm] = useTabValue("directory.search", "");
  const [archived, include] = useTabValue("directory.archived", false);
  const [editing, edit] = useState("");
  const players = editing
    ? data.players.filter((p) => p.id === editing)
    : search(data.players, term, archived);
  return (
    <>
      <section className="directory">
        <div className="row">
          <h1>Players</h1>
          <button disabled={!!editing} onClick={() => edit("new")}>
            Add player
          </button>
        </div>
        {editing === "new" ? (
          <PlayerForm
            {...props}
            initial={term}
            close={() => {
              edit("");
              setTerm("");
            }}
          />
        ) : (
          <>
            <label>
              Search players
              <input
                type="search"
                disabled={!!editing}
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={archived}
                onChange={(e) => include(e.target.checked)}
              />{" "}
              Include archived
            </label>
            {!players.length && <p>No players found.</p>}
            {players.map((p) => (
              <div className="item" key={p.id}>
                {editing === p.id ? (
                  <PlayerForm
                    {...props}
                    player={p}
                    close={() => {
                      edit("");
                      setTerm("");
                    }}
                  />
                ) : (
                  <div className="person-row">
                    <Link
                      to={"/players/" + p.id}
                      state={{ fromDirectory: true }}
                    >
                      <span className="initials" aria-hidden>
                        {Array.from(p.display_name)[0]?.toUpperCase()}
                      </span>
                      <Identity player={p} players={data.players} />
                    </Link>
                    <div className="row">
                      <button onClick={() => edit(p.id)}>Edit</button>
                      <button
                        onClick={() => {
                          if (
                            p.archived_at ||
                            confirm(
                              "Archive this player? Existing attendance will stay intact.",
                            )
                          )
                            void save({
                              op: "player",
                              id: p.id,
                              display_name: p.display_name,
                              version: p.version,
                              roster_type: p.roster_type,
                              archived: !p.archived_at,
                            });
                        }}
                      >
                        {p.archived_at ? "Restore" : "Archive"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </>
        )}
      </section>
      {player && !props.blocked && (
        <Suspense fallback={<p role="status">Loading profile…</p>}>
          <DirectoryProfile
            {...props}
            id={player}
            ids={players.map((p) => p.id)}
          />
        </Suspense>
      )}
    </>
  );
}
