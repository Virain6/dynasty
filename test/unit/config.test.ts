import { test, expect } from "vitest";
import { validConfig } from "../../src/config";
test("requires public keys and secure remote origins", () => {
  const key = "sb_publishable_test";
  expect(validConfig("http://127.0.0.1:54321", key)).toBe(true);
  expect(validConfig("https://example.test", key)).toBe(true);
  expect(validConfig("http://example.test", key)).toBe(false);
  expect(validConfig("https://example.test", "invalid")).toBe(false);
  expect(validConfig("", key)).toBe(false);
});
