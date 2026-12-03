import { expect, test } from "vitest";
import { parseJapanTime } from "../src/schedule.js";

test("researcher input is interpreted in Japan time", () => {
  expect(parseJapanTime("2026-11-27", "17:05")).toBe(Date.UTC(2026, 10, 27, 8, 5));
  expect(parseJapanTime("2026/11/27", "9:05")).toBe(Date.UTC(2026, 10, 27, 0, 5));
});

test("invalid calendar dates and times are rejected", () => {
  expect(parseJapanTime("2026-02-30", "17:05")).toBeNull();
  expect(parseJapanTime("2026-11-27", "24:00")).toBeNull();
});
