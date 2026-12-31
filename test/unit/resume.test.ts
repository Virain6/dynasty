import { afterEach, expect, test, vi } from "vitest";
import {
  courtAccount,
  courtKey,
  remember,
  resumeRuns,
} from "../../src/courtStorage";
import { context } from "../../src/context";
import type { Booking } from "../../src/domain";
import type { Court } from "../../src/court";
afterEach(() => {
  courtAccount("");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const event = (id: string, status: Booking["status"]) =>
  ({ id, status, starts_at: "2030-01-01T00:00Z" }) as Booking;
test("authorized destinations deduplicate live status and local games, ignore stale or unrelated drafts", () => {
  const storage = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    setItem: (key: string, value: string) => storage.set(key, value),
    getItem: (key: string) => storage.get(key),
  });
  courtAccount("owner");
  const events = [
    event("a", "in_progress"),
    event("b", "scheduled"),
    event("c", "cancelled"),
    event("d", "completed"),
    event("e", "scheduled"),
    event("f", "in_progress"),
  ];
  const now = vi.spyOn(Date, "now");
  for (const [i, e] of events.entries()) {
    now.mockReturnValue(i);
    if (e.id !== "f")
      remember(courtKey("group", e.id), {
        id: e.id,
        sequence: 0,
        phase: e.id === "e" ? "setup" : "score",
        scores: ["2", "1"],
        slots: [0, 1],
        sides: [["1"], ["2"]],
        bench: [[], []],
        only: [],
        undo: [],
      } as unknown as Court);
  }
  const list = resumeRuns("group", events);
  expect(list.map((l) => l.to)).toEqual([
    "/runs/b?court",
    "/runs/a?court",
    "/runs/f",
  ]);
  expect(context(events, Date.now(), list[0].event).event?.id).toBe("b");
  expect(resumeRuns("another", events).map((l) => l.to)).toEqual([
    "/runs/a",
    "/runs/f",
  ]);
  courtAccount("member");
  expect(resumeRuns("group", events).every((l) => !l.local)).toBe(true);
});
test("unavailable storage preserves the active run overview fallback", () => {
  courtAccount("test");
  vi.stubGlobal("sessionStorage", {
    getItem: () => {
      throw Error();
    },
  });
  expect(
    resumeRuns("g", [event("a", "in_progress"), event("b", "scheduled")]).map(
      (l) => l.to,
    ),
  ).toEqual(["/runs/a"]);
});
