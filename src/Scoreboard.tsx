import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowLeftRight,
  ChevronLeft,
  Eye,
  ChevronDown,
  Lock,
  Redo2,
  SlidersHorizontal,
  Undo2,
  Unlock,
} from "lucide-react";
import { Wordmark } from "./Brand";
import { Warning } from "./Precision";
import { indices, point, scoreEvent, title, travel, type Court } from "./court";

type Props = {
  d: Court;
  game: number;
  root: string;
  storage: boolean;
  twos: boolean;
  update: (patch: Partial<Court>) => void;
  lineup: (i: number) => void;
  final: () => void;
  children: React.ReactNode;
};

export function Scoreboard({
  d,
  game,
  root,
  storage,
  twos,
  update,
  lineup,
  final,
  children,
}: Props) {
  const watch = d.phase === "watch";
  const [locked, lock] = useState(false);
  const [editing, edit] = useState(false);
  const [offset, browse] = useState(0);
  const pointer = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppress = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const latest = d.undo.length - 1;
  const index = Math.max(0, latest - offset);
  const event = scoreEvent(d, index);
  const order = d.reverse ? [1, 0] : indices;
  const label = (i: number) => title(d.slots[i], i);
  const tone = (i: number) => (d.slots[i] < 0 ? i : d.slots[i]);
  function step(by: number) {
    browse((n) => Math.max(0, Math.min(latest, n + by)));
  }
  function cancelHold() {
    window.clearTimeout(timer.current);
  }
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!watch || !offset) return;
    const t = window.setTimeout(() => browse(0), 5000);
    return () => window.clearTimeout(t);
  }, [watch, offset]);
  function write(next: Court) {
    browse(0);
    update(next);
  }
  return (
    <div
      className={"court scoreboard " + (watch ? "watch" : "")}
      onPointerDownCapture={(e) => {
        if (!e.isPrimary) return;
        suppress.current = false;
        pointer.current = null;
        if (
          locked ||
          e.button !== 0 ||
          (e.target as Element).closest(
            "input,dialog,.score-inputs,.lock-control",
          )
        )
          return;
        pointer.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
      }}
      onPointerMoveCapture={(e) => {
        const p = pointer.current;
        if (
          p?.id === e.pointerId &&
          Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10
        )
          suppress.current = true;
      }}
      onPointerCancel={() => {
        pointer.current = null;
        cancelHold();
      }}
      onPointerUpCapture={(e) => {
        const p = pointer.current;
        if (!p || p.id !== e.pointerId) return;
        pointer.current = null;
        const dy = e.clientY - p.y;
        if (Math.abs(dy) > 25 && Math.abs(dy) > Math.abs(e.clientX - p.x)) {
          suppress.current = true;
          step(dy > 0 ? 1 : -1);
        }
      }}
      onClickCapture={(e) => {
        if (suppress.current && e.detail) {
          e.preventDefault();
          e.stopPropagation();
          suppress.current = false;
        }
      }}
    >
      <div className="row court-head">
        {locked ? (
          <Wordmark />
        ) : (
          <Link aria-label="Run" to={root}>
            <Wordmark />
          </Link>
        )}
        <button disabled={locked} onClick={() => update({ phase: "live" })}>
          <ChevronLeft size={15} />
          Game {game} · Live
        </button>
        {watch && (
          <button
            className="lock-control"
            aria-label={
              locked ? "Unlock spectator view" : "Lock spectator view"
            }
            onPointerDown={(e) => {
              if (locked && e.isPrimary && e.button === 0) {
                cancelHold();
                timer.current = window.setTimeout(() => {
                  suppress.current = true;
                  lock(false);
                }, 2000);
                e.currentTarget.setPointerCapture(e.pointerId);
              }
            }}
            onPointerUp={cancelHold}
            onLostPointerCapture={cancelHold}
            onClick={(e) => {
              if (!locked) lock(true);
              else if (!e.detail) lock(false);
            }}
          >
            {locked ? <Lock /> : <Unlock />}
          </button>
        )}
        {!locked && (
          <button
            aria-label={watch ? "Scorekeeper" : "Spectator view"}
            onClick={() => {
              edit(false);
              update({ phase: watch ? "score" : "watch" });
            }}
          >
            {watch ? <SlidersHorizontal /> : <Eye />}
          </button>
        )}
      </div>
      {!storage && (
        <Warning>
          Recovery unavailable. Keep this tab open until you save.
        </Warning>
      )}
      <span className="point-readout" role="status">
        {event &&
          "Point " +
            (index + 1) +
            " of " +
            (latest + 1) +
            ", " +
            label(event.side) +
            " " +
            (event.delta > 0 ? "plus " : "") +
            event.delta +
            ", " +
            indices
              .map((i) => label(i) + " " + (event.after[i] || "0"))
              .join(", ")}
      </span>
      <div className="trail" data-color={event ? tone(event.side) : 0}>
        <button
          aria-label="Older point"
          disabled={locked || !index}
          onClick={() => step(1)}
        >
          {offset ? index + 1 + " / " + (latest + 1) : "Last point"}
        </button>
        <button
          className="trail-event"
          aria-label="Return to live point"
          disabled={locked || !offset}
          data-up={index > 0}
          data-down={offset > 0}
          onClick={() => browse(0)}
        >
          {event
            ? label(event.side) +
              " " +
              (event.delta > 0 ? "+" : "") +
              event.delta
            : "No points"}
        </button>
        <button
          aria-label="Newer point"
          disabled={locked || !offset}
          onClick={() => step(-1)}
        >
          {order.map((i) => event?.after[i] || "0").join(" – ")}
        </button>
      </div>
      <div className="score-grid" aria-live="polite">
        {order.map((i) => (
          <div key={i} data-color={tone(i)}>
            <h2>
              {watch ? (
                label(i)
              ) : (
                <button
                  aria-label={"Change " + label(i) + " lineup"}
                  onClick={() => lineup(i)}
                >
                  {label(i)} <ChevronDown size={16} />
                </button>
              )}
            </h2>
            <strong
              style={
                {
                  "--digits": Math.max(2, d.scores[i].length),
                } as React.CSSProperties
              }
            >
              {d.scores[i].padStart(2, "0")}
            </strong>
            {!watch && (
              <div className="points">
                {(twos ? [2, 3] : [1, 2]).map((n) => (
                  <button
                    key={n}
                    aria-label={label(i) + " plus " + n}
                    onClick={() => write(point(d, i, n))}
                  >
                    +{n}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {watch ? (
        <p>
          {locked
            ? "Locked · Hold the lock for 2 seconds or use Enter"
            : "Spectator · This device only"}
        </p>
      ) : (
        <>
          <div className="score-tools">
            <button disabled={!d.undo.length} onClick={() => write(travel(d))}>
              <Undo2 />
              Undo
            </button>
            <button
              disabled={!d.redo?.length}
              onClick={() => write(travel(d, true))}
            >
              <Redo2 />
              Redo
            </button>
            <button onClick={() => update({ reverse: !d.reverse })}>
              <ArrowLeftRight />
              Swap sides
            </button>
            <button
              aria-label="Adjust score"
              aria-expanded={editing}
              onClick={() => {
                browse(0);
                edit(!editing);
              }}
            >
              <SlidersHorizontal />
              {editing ? "Done" : "Adjust"}
            </button>
          </div>
          {editing && (
            <div className="adjustment">
              {children}
              <button
                className="danger"
                onClick={() => {
                  if (
                    window.confirm(
                      "Reset this game's scores and point history? Lineups will stay unchanged.",
                    )
                  ) {
                    write({
                      ...d,
                      scores: ["", ""],
                      undo: [],
                      redo: [],
                      winner: "",
                    });
                    edit(false);
                  }
                }}
              >
                Reset score
              </button>
            </div>
          )}
          <button className="action" aria-label="Record result" onClick={final}>
            Finish game
          </button>
        </>
      )}
    </div>
  );
}
