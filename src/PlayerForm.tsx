import { Warning } from "./Precision";
import { useState } from "react";
import type { Player } from "./domain";
import type { Screen } from "./useRuns";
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
      {duplicate && <Warning>This name is already on the roster.</Warning>}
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
