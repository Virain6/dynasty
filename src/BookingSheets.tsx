import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Temporal } from "@js-temporal/polyfill";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Sheet } from "./Precision";
import { local, repeated, today, type Booking } from "./domain";
import { stamp, shifted, millis, type Stamp } from "./booking";
import { nextBooking } from "./context";
import { calendarDays } from "./booking";
export function Panel({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <Sheet
      ref={ref}
      aria-label={title}
      className="booking-panel"
      onClose={close}
    >
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={() => ref.current?.close()}>
          {title === "Time" ? "Cancel" : <X />}
        </button>
      </div>
      {children}
    </Sheet>
  );
}
export function dayLabel(date: string, year = true) {
  return Temporal.PlainDate.from(date).toLocaleString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
  });
}
export function pretty(s: Stamp) {
  return s.time
    ? Temporal.PlainTime.from(s.time).toLocaleString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      })
    : "Choose time";
}
export function durationLabel(n: number) {
  return !n
    ? "No end time"
    : n % 60
      ? n + " min"
      : n === 60
        ? "1 hour"
        : n / 60 + " hours";
}
export function DatePicker({
  events,
  value,
  pick,
}: {
  events: Booking[];
  value: string;
  pick: (v: string) => void;
}) {
  const [date, set] = useState(() => Temporal.PlainDate.from(value));
  const now = today(),
    hint = nextBooking(events, Date.now());
  const shortcuts = [
    now,
    Temporal.PlainDate.from(now).add({ days: 1 }).toString(),
    hint?.date,
  ];
  return (
    <>
      <div className="row">
        {shortcuts.map(
          (day, i) =>
            day &&
            shortcuts.indexOf(day) === i && (
              <button key={day} onClick={() => pick(day)}>
                {["Today", "Tomorrow"][i] ?? dayLabel(day, false)}
              </button>
            ),
        )}
      </div>
      <div className="row">
        <button
          aria-label="Previous month"
          onClick={() => set(date.subtract({ months: 1 }))}
        >
          <ChevronLeft />
        </button>
        <h3>
          {date.toLocaleString("en-US", { month: "long", year: "numeric" })}
        </h3>
        <button
          aria-label="Next month"
          onClick={() => set(date.add({ months: 1 }))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="calendar">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => (
          <span key={x}>{x}</span>
        ))}
        {calendarDays(date, true).map((d) => {
          const id = d.toString(),
            booked = events.filter(
              (e) =>
                e.status !== "cancelled" && local(e.starts_at).startsWith(id),
            );
          return (
            <button
              key={id}
              aria-label={dayLabel(id) + ", " + booked.length + " runs"}
              aria-pressed={value === id}
              aria-current={now === id ? "date" : undefined}
              className={date.month !== d.month ? "adjacent" : ""}
              onClick={() => pick(id)}
            >
              {d.day}
              <span>
                {booked.slice(0, 3).map((e) => (
                  <i key={e.id} className={e.status}>
                    ●
                  </i>
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
export function LocationPicker({
  events,
  value,
  pick,
}: {
  events: Booking[];
  value: string;
  pick: (v: string) => void;
}) {
  const [q, set] = useState("");
  const map = new Map<string, { name: string; count: number }>();
  for (const e of [...events].sort(
    (a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at),
  )) {
    const name = e.location?.trim();
    if (
      !name ||
      e.status === "cancelled" ||
      !name.toLowerCase().includes(q.trim().toLowerCase())
    )
      continue;
    const key = name.toLowerCase(),
      row = map.get(key);
    if (row) row.count++;
    else map.set(key, { name, count: 1 });
  }
  const list = [...map.values()];
  return (
    <>
      <input
        type="search"
        placeholder="Search or add a location"
        aria-label="Location"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {[
        list.filter((x) => x.count > 1).sort((a, b) => b.count - a.count),
        list.filter((x) => x.count === 1),
      ].map(
        (section, i) =>
          section.length > 0 && (
            <div key={i}>
              <h3>{i ? "Recent" : "Frequent"}</h3>
              {section.map(({ name }) => (
                <button
                  key={name}
                  className="pick"
                  aria-label={name}
                  aria-pressed={name === value}
                  onClick={() => pick(name)}
                >
                  {name}
                  {name === value ? " ✓" : ""}
                </button>
              ))}
            </div>
          ),
      )}
      {q.trim() && !map.has(q.trim().toLowerCase()) && (
        <button className="action" onClick={() => pick(q.trim())}>
          Add {q.trim()}
        </button>
      )}
      {value && <button onClick={() => pick("")}>Clear location</button>}
    </>
  );
}
export type Times = { start: Stamp; end: Stamp; minutes: number };
export function move(start: Stamp, minutes: number) {
  return { start, minutes, end: shifted(start, minutes * 60000) ?? stamp() };
}
export function TimePicker({
  value,
  pick,
}: {
  value: Times;
  pick: (v: Times) => void;
}) {
  const [draft, set] = useState(value),
    { start, end, minutes } = draft;
  function input(label: string, s: Stamp, change: (s: Stamp) => void) {
    return (
      <div className="clock-fields">
        <label>
          {label} time
          <input
            type="time"
            value={s.time}
            onChange={(e) =>
              change({ ...s, time: e.target.value, occurrence: "" })
            }
          />
        </label>
        <label>
          {label} date
          <input
            type="date"
            value={s.date}
            onChange={(e) =>
              change({ ...s, date: e.target.value, occurrence: "" })
            }
          />
        </label>
        {s.date && s.time && repeated(s.date + "T" + s.time) && (
          <label>
            Repeated {label} time
            <select
              value={s.occurrence}
              onChange={(e) => change({ ...s, occurrence: e.target.value })}
            >
              <option value="">Choose occurrence</option>
              <option value="earlier">First</option>
              <option value="later">Second</option>
            </select>
          </label>
        )}
      </div>
    );
  }
  const valid =
    Number.isFinite(millis(start)) &&
    ((minutes === 0 && !end.time) ||
      (Number.isInteger(minutes) &&
        minutes > 0 &&
        millis(end) > millis(start)));
  return (
    <>
      <div className="time-pair">
        {input("Start", start, (s) => set(move(s, minutes)))}
        {(minutes !== 0 || end.time) &&
          input("End", end, (s) => {
            if (
              s.date === start.date &&
              s.time < start.time &&
              s.time !== end.time &&
              !repeated(s.date + "T" + s.time)
            )
              s.date = Temporal.PlainDate.from(start.date)
                .add({ days: 1 })
                .toString();
            set({
              start,
              end: s,
              minutes: (millis(s) - millis(start)) / 60000,
            });
          })}
      </div>
      {end.date && end.date > start.date && (
        <p>Next day · {dayLabel(end.date)}</p>
      )}
      <div className="p4-presets">
        {[60, 90, 120, 150, 0].map((n) => (
          <button
            key={n}
            aria-pressed={n === minutes}
            onClick={() => set(move(start, n))}
          >
            {n ? n + " min" : "No end time"}
          </button>
        ))}
      </div>
      <label>
        Custom duration (minutes)
        <input
          type="number"
          min="1"
          value={Number.isFinite(minutes) && minutes > 0 ? minutes : ""}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (n < 1000000) set(move(start, n));
          }}
        />
      </label>
      <p>
        Toronto time
        {!valid ? " · Choose valid times and resolve any repeated hour." : ""}
      </p>
      <button className="action" disabled={!valid} onClick={() => pick(draft)}>
        Set time
      </button>
    </>
  );
}
