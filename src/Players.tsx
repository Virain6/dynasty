import { SectionTabs } from "./Precision";
import { emptyLine } from "./stats/analytics";
import { PlayerForm } from "./PlayerForm";
export { PlayerForm };
import { useStats } from "./stats/useStats";
import { pct } from "./stats/Display";
import { provisionalGames, defaultMeetings, rank } from "./stats/analytics";
import { Profile } from "./stats/Profile";
import { Comparison, useCompare } from "./stats/PairSummary";
import "./stats/stats.css";
import "./directory.css";
import { Link, useParams, useNavigate, useLocation } from "react-router";
import { useTabValue } from "./Navigation";
import { useState } from "react";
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
export function Roster(props: Screen & { blocked: boolean }) {
  const { player } = useParams(),
    nav = useNavigate(),
    location = useLocation();
  const { data, save } = props;
  const { league, error, retry } = useStats(data, "All Time", "", "");
  const [minimum] = useTabValue("stats.minimum", provisionalGames);
  const [pair] = useTabValue("stats.pair", defaultMeetings);
  const [term, setTerm] = useTabValue("directory.search", "");
  const [archived, include] = useTabValue("directory.archived", false);
  const [kind, filter] = useTabValue("directory.kind", "All");
  const [sort, order] = useTabValue("directory.order", "Name A–Z");
  const [editing, edit] = useState("");
  const [picks, pick] = useTabValue<string[] | undefined>(
    "directory.picks",
    undefined,
  );
  const compare = useCompare();
  const [menu, toggle] = useState("");
  const lines = new Map(league?.lines.map((l) => [l.id, l]));
  const all = search(data.players, term, archived);
  const players = editing
    ? data.players.filter((p) => p.id === editing)
    : all.filter((p) => kind === "All" || kind === p.roster_type);
  function value(id: string) {
    const l = lines.get(id);
    return !l
      ? -1
      : sort === "Games played"
        ? l.gp
        : sort === "Wins"
          ? l.w
          : l.rate!;
  }
  if (sort !== "Name A–Z") players.sort((a, b) => value(b.id) - value(a.id));
  const current =
    league && player
      ? rank(league.lines, "rate", true, minimum).find(
          (e) => e.line.id === player,
        )
      : undefined;
  function close() {
    if (location.state?.fromDirectory) nav(-1);
    else nav("/players", { replace: true });
  }
  function done() {
    edit("");
    setTerm("");
    filter("All");
    toggle("");
  }
  function selected(id?: string) {
    const person = data.players.find((p) => p.id === id);
    if (person && league)
      return lines.get(person.id) ?? emptyLine(person, person.display_name);
  }
  const a = selected(picks?.[0]),
    b = selected(picks?.[1]);
  return (
    <>
      <section className="directory">
        <div className="row">
          <h1>{picks ? "Compare" : "Players"}</h1>
          {picks ? (
            <button
              onClick={() => {
                pick(undefined);
              }}
            >
              Cancel
            </button>
          ) : (
            <button disabled={!!editing} onClick={() => edit("new")}>
              Add player
            </button>
          )}
        </div>
        {error && (
          <p role="alert">
            {error}
            <button onClick={retry}>Retry</button>
          </p>
        )}
        {!league && !error && (
          <p role="status" className="sr-only">
            Loading records…
          </p>
        )}
        {editing === "new" ? (
          <PlayerForm {...props} initial={term} close={done} />
        ) : (
          <>
            {picks && (
              <div className="picks">
                {picks.length} of 2 selected{" "}
                {picks.map((id) => (
                  <button
                    key={id}
                    onClick={() => pick(picks.filter((p) => p !== id))}
                  >
                    {selected(id)?.name} ×
                  </button>
                ))}
              </div>
            )}
            <input
              type="search"
              aria-label="Search players"
              placeholder="Search players"
              disabled={!!editing}
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
            <SectionTabs className="roster-tabs">
              {[
                ["All", "All"],
                ["regular", "Regulars"],
                ["guest", "Guests"],
              ].map(([v, label]) => (
                <button
                  key={v}
                  disabled={!!editing}
                  aria-pressed={kind === v}
                  onClick={() => filter(v)}
                >
                  {label}{" "}
                  {v === "All"
                    ? all.length
                    : all.filter((p) => p.roster_type === v).length}
                </button>
              ))}
            </SectionTabs>
            <div className="row">
              <select
                aria-label="Sort players"
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                {["Name A–Z", "Games played", "Wins", "Win rate"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              {!picks && (
                <button
                  disabled={!!editing}
                  onClick={() => {
                    pick([]);
                    toggle("");
                  }}
                >
                  Compare ⇄
                </button>
              )}
            </div>
            <label className="archive-filter">
              <input
                type="checkbox"
                checked={archived}
                onChange={(e) => include(e.target.checked)}
              />{" "}
              Include archived
            </label>
            {!players.length ? (
              <p>No players found.</p>
            ) : (
              <div className="directory-grid captions">
                <span>Player</span>
                <span>W–L</span>
                <span>Win %</span>
              </div>
            )}
            {players.map((p) => {
              const line = lines.get(p.id);
              const label = (
                <>
                  <span className="initials" aria-hidden>
                    {Array.from(p.display_name)[0]?.toUpperCase()}
                  </span>
                  <Identity player={p} players={data.players} />
                </>
              );
              return (
                <div key={p.id}>
                  {editing === p.id ? (
                    <PlayerForm {...props} player={p} close={done} />
                  ) : (
                    <>
                      <div className="directory-grid">
                        {picks ? (
                          <button
                            className="pick-player"
                            aria-pressed={picks.includes(p.id)}
                            disabled={
                              !league ||
                              (picks.length === 2 && !picks.includes(p.id))
                            }
                            onClick={() =>
                              pick(
                                picks.includes(p.id)
                                  ? picks.filter((id) => id !== p.id)
                                  : [...picks, p.id],
                              )
                            }
                          >
                            {label}
                          </button>
                        ) : (
                          <Link
                            to={"/players/" + p.id}
                            state={{ fromDirectory: true }}
                          >
                            {label}
                          </Link>
                        )}
                        <span>{line ? line.w + "–" + line.l : "—"}</span>
                        <b>
                          {!league && !error ? "…" : pct(line?.rate ?? null)}
                          {line && line.gp < minimum && (
                            <sup aria-label="Provisional">*</sup>
                          )}
                        </b>
                        {picks ? (
                          <span>{picks.includes(p.id) ? "✓" : ""}</span>
                        ) : (
                          <button
                            aria-label={"Manage " + p.display_name}
                            aria-expanded={menu === p.id}
                            onClick={() => toggle(menu === p.id ? "" : p.id)}
                          >
                            •••
                          </button>
                        )}
                      </div>
                      {!picks && menu === p.id && (
                        <div className="row">
                          <button onClick={() => edit(p.id)}>Edit</button>
                          <button
                            onClick={async () => {
                              if (
                                p.archived_at ||
                                confirm(
                                  "Archive this player? Existing attendance will stay intact.",
                                )
                              ) {
                                await save({
                                  op: "player",
                                  id: p.id,
                                  display_name: p.display_name,
                                  version: p.version,
                                  roster_type: p.roster_type,
                                  archived: !p.archived_at,
                                });
                              }
                            }}
                          >
                            {p.archived_at ? "Restore" : "Archive"}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
            {!editing && !!players.length && (
              <p className="roster-note">
                All time · * Provisional under {minimum} games. A dash means no
                recorded results.
              </p>
            )}
            {picks && (
              <>
                <small>Select any two players.</small>
                <button
                  className="action compare-go"
                  disabled={!a || !b}
                  onClick={() => {
                    if (a && b) compare([a.id, b.id], "Players");
                  }}
                >
                  Compare players →
                </button>
              </>
            )}
          </>
        )}
      </section>
      {player &&
        !props.blocked &&
        (league ? (
          <Profile
            {...props}
            id={player}
            league={league}
            range="All Time"
            pair={pair}
            line={current?.line}
            place={current?.place}
            qualified={current?.qualified}
            metric="WIN%"
            order={players.map((p) => p.id)}
            close={close}
            change={(next) =>
              nav("/players/" + next, { replace: true, state: location.state })
            }
          />
        ) : (
          <button onClick={close}>Close</button>
        ))}
      {league && !props.blocked && (
        <Comparison
          data={data}
          league={league}
          minimum={pair}
          individual={minimum}
          range="All Time"
        />
      )}
    </>
  );
}
