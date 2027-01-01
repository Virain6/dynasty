import type { Booking } from "./domain";
import type { Court } from "./court";
const prefix = "dynasty.court.v1.";
let account = "";
export function courtAccount(id: string) {
  if (!id || (account && id !== account)) clearCourt();
  account = id;
}
export function clearCourt() {
  try {
    for (const k of Object.keys(sessionStorage))
      if (k.startsWith(prefix)) sessionStorage.removeItem(k);
  } catch {
    /* storage unavailable */
  }
}
export function courtKey(group: string, event: string) {
  return prefix + account + "." + group + "." + event;
}
export function remember(key: string, d: Court | null) {
  try {
    if (!account || !key.startsWith(prefix + account + ".")) return false;
    if (d)
      sessionStorage.setItem(
        key,
        JSON.stringify({ ...d, touched: Date.now() }),
      );
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
type StoredCourt = Court & { touched?: number };
export function recall(key: string): StoredCourt | undefined {
  try {
    const d = JSON.parse(
      sessionStorage.getItem(key) ?? "null",
    ) as StoredCourt | null;
    if (
      d &&
      typeof d.id === "string" &&
      ["setup", "live", "score", "watch", "result"].includes(d.phase) &&
      [d.sides, d.bench, d.slots, d.scores].every(
        (v) => Array.isArray(v) && v.length === 2,
      ) &&
      d.id.length > 0 &&
      Number.isSafeInteger(d.sequence) &&
      d.sequence >= 0 &&
      d.slots.every((i) => Number.isSafeInteger(i) && i >= -1) &&
      d.scores.every((s) => typeof s === "string" && /^\d*$/.test(s)) &&
      [...d.sides, ...d.bench, d.only, d.undo].every(Array.isArray) &&
      Array.isArray(d.redo ?? []) &&
      [...d.undo, ...(d.redo ?? [])].every(
        (pair) =>
          Array.isArray(pair) &&
          pair.length === 2 &&
          pair.every((v) => typeof v === "string" && /^\d*$/.test(v)),
      ) &&
      [...d.sides, ...d.bench, d.only].every((side) =>
        side.every((id) => typeof id === "string" && id.length),
      ) &&
      new Set([...d.sides, ...d.bench].flat()).size ===
        d.sides.flat().length + d.bench.flat().length
    )
      return d;
  } catch {
    /* Ignore unreadable local state. */
  }
}

// Only consider runs in the current authorized snapshot. A saved local
// game and a server-side active status are one destination, not two.
export function resumeRuns(group: string, events: Booking[]) {
  const entries = [];
  for (const event of events) {
    if (event.status !== "scheduled" && event.status !== "in_progress")
      continue;
    const draft = account ? recall(courtKey(group, event.id)) : undefined;
    const local =
      !!draft && (draft.phase !== "setup" || event.status === "in_progress");
    if (!local && event.status !== "in_progress") continue;
    entries.push({
      event,
      draft,
      local,
      touched: local ? (draft.touched ?? 0) : 0,
      to: "/runs/" + event.id + (local ? "?court" : ""),
    });
  }
  return entries.sort(
    (a, b) =>
      Number(b.local) - Number(a.local) ||
      b.touched - a.touched ||
      Date.parse(a.event.starts_at) - Date.parse(b.event.starts_at) ||
      a.event.id.localeCompare(b.event.id),
  );
}
