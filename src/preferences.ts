import { createContext } from "react";

export const AccountIdentity = createContext({ id: "", name: "", email: "" });
export const options = {
  size: { "2": "2v2", "3": "3v3", "4": "4v4", "5": "5v5", "6": "6v6" },
  generation: { random: "Random", manual: "Manual" },
  rotation: { winner: "Winner stays", waiting: "Longest waiting" },
  scoring: { ones: "+1 / +2", twos: "+2 / +3" },
  duration: {
    "60": "1 hour",
    "90": "1½ hours",
    "120": "2 hours",
    "150": "2½ hours",
    "180": "3 hours",
    "0": "No end time",
  },
};
export type Defaults = {
  [K in keyof typeof options]: keyof (typeof options)[K];
};
export const standard: Defaults = {
  size: "4",
  generation: "random",
  rotation: "winner",
  scoring: "ones",
  duration: "120",
};
function key(id: string, event?: string) {
  return "dynasty.basketball.v1." + id + (event ? ".run." + event : "");
}
export function readDefaults(id: string, event?: string): Defaults {
  try {
    const raw = id && localStorage.getItem(key(id, event));
    if (raw) {
      const candidate = JSON.parse(raw);
      if (
        (Object.keys(options) as (keyof Defaults)[]).every(
          (k) =>
            typeof candidate?.[k] === "string" &&
            Object.hasOwn(options[k], candidate[k]),
        )
      )
        return candidate;
    }
  } catch {
    /* Storage can be disabled. */
  }
  return standard;
}
export function storeDefaults(
  id: string,
  value: Defaults,
  event?: string,
  replace = false,
) {
  if (!id) return false;
  try {
    const k = key(id, event);
    if (!replace && event && localStorage.getItem(k) !== null) return false;
    localStorage.setItem(k, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
