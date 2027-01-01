import { Temporal } from "@js-temporal/polyfill";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { readPlay } from "./data";
import { courtKey, recall } from "./courtStorage";
import type { Booking } from "./domain";
import type { Screen } from "./useRuns";
export function transition(e: Booking, status: Booking["status"]) {
  const {
    id,
    version,
    title,
    location,
    starts_at,
    ends_at,
    notes,
    target_team_size,
  } = e;
  return {
    op: "event" as const,
    id,
    version,
    title,
    location,
    starts_at: Temporal.Instant.from(starts_at).toString(),
    ends_at: ends_at ? Temporal.Instant.from(ends_at).toString() : null,
    notes,
    target_team_size,
    status,
  };
}
export function StartRun({ event, save, data }: { event: Booking } & Screen) {
  const navigate = useNavigate(),
    lock = useRef(false);
  const [loading, set] = useState(false),
    [failed, fail] = useState(false);
  const current = useRef(true);
  useEffect(() => {
    current.current = true;
    return () => {
      current.current = false;
    };
  }, []);
  async function start() {
    if (lock.current || event.status !== "scheduled") return;
    lock.current = true;
    set(true);
    fail(false);
    try {
      const play = await readPlay(event.id);
      if (!current.current) return;
      if (!play) throw Error();
      const key = courtKey(data.group_id, event.id);
      if ((await save(transition(event, "in_progress"))) && current.current)
        navigate(
          "/runs/" +
            event.id +
            (recall(key) || play.teams.length >= 2 ? "?court" : "?tab=Teams"),
        );
    } catch {
      fail(true);
    } finally {
      lock.current = false;
      set(false);
    }
  }
  return (
    <>
      <button className="action" disabled={loading} onClick={start}>
        {loading ? "Starting…" : "Start run →"}
      </button>
      {failed && (
        <p role="alert">Couldn’t check teams. Refresh and try again.</p>
      )}
    </>
  );
}
