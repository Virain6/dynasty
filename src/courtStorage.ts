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
      [...d.sides, ...d.bench, d.only, d.undo].every(Array.isArray)
    )
      return d;
  } catch {
    /* Ignore unreadable local state. */
  }
}

export function activeCourt(
  group: string,
  events: import("./domain").Booking[],
) {
  if (!account) return;
  const scope = courtKey(group, "");
  let recent = -1;
  let active: string | undefined;
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (!key.startsWith(scope)) continue;
      const id = key.slice(scope.length);
      const game = recall(key);
      if (!game || game.phase === "setup" || (game.touched ?? 0) <= recent)
        continue;
      if (
        !events.some(
          (e) =>
            e.id === id &&
            (e.status === "scheduled" || e.status === "in_progress"),
        )
      )
        continue;
      active = id;
      recent = game.touched ?? 0;
    }
  } catch {
    return;
  }
  return active;
}
