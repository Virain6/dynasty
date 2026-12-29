import { afterEach, expect, test, vi } from "vitest";
import { readDefaults, standard, storeDefaults } from "../../src/preferences";
afterEach(() => vi.unstubAllGlobals());
test("basketball defaults are personal, scoped to future runs and reset independently", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
  const custom = {
    ...standard,
    generation: "manual",
    rotation: "waiting",
    scoring: "twos",
    size: "5",
    duration: "90",
  } as const;
  expect(storeDefaults("one", custom)).toBe(true);
  expect(readDefaults("one")).toEqual(custom);
  expect(readDefaults("two")).toEqual(standard);
  expect(readDefaults("one", "older")).toEqual(standard);
  expect(storeDefaults("one", custom, "new")).toBe(true);
  storeDefaults("one", standard);
  expect(storeDefaults("one", standard, "new")).toBe(false);
  expect(readDefaults("one", "new")).toEqual(custom);
  expect(readDefaults("two", "new")).toEqual(standard);
  expect(storeDefaults("", custom)).toBe(false);
});
test("invalid preferences and unavailable storage fall back safely", () => {
  for (const value of [
    "invalid",
    JSON.stringify({ ...standard, size: "-1" }),
    JSON.stringify({ ...standard, scoring: "constructor" }),
  ]) {
    vi.stubGlobal("localStorage", { getItem: () => value });
    expect(readDefaults("one")).toEqual(standard);
  }
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw Error();
    },
    setItem: () => {
      throw Error();
    },
  });
  expect(readDefaults("one")).toEqual(standard);
  expect(storeDefaults("one", standard)).toBe(false);
});
