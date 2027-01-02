import assert from "node:assert/strict";
import { test } from "node:test";
import type { Holiday } from "@holiday-lk/data";
import { isLeaveRange, readLeave, usedDays, workingDays, type LeaveEntry } from "../src/leave.ts";

const entry = (change: object = {}): LeaveEntry => ({ id: "a", type: "annual", start: "2099-06-01", end: "2099-06-02", days: 2, ...change });
const book = (...entries: unknown[]) => ({ version: 1, allowance: { annual: 14 }, entries });

test("readLeave keeps good records and drops unknown fields", () => {
  const read = readLeave(JSON.parse(JSON.stringify(book({ ...entry({ days: 0.5 }), reason: "private" }))));
  assert.deepEqual(read, book(entry({ days: 0.5 })));
});

test("readLeave refuses a file when any part is wrong", () => {
  const bad = [null, [], "text", {}, { ...book(), version: 2 }, { ...book(), allowance: { sick: -1 } }, { ...book(), entries: {} },
    book(entry(), entry()), book(entry({ type: "other" })), book(entry({ days: 0 })), book(entry({ days: 1.3 })), book(entry({ days: "2" })),
    book(entry({ start: "2099-06-03" })), book(entry({ end: "2100-01-02" })), book(entry({ end: "2099-06-31" })), book(null)];
  for (const value of bad) assert.equal(readLeave(value), undefined, JSON.stringify(value));
});

test("a range must be in order and inside one year", () => {
  assert.equal(isLeaveRange("2099-12-31", "2099-12-31"), true);
  assert.equal(isLeaveRange("2099-12-31", "2100-01-01"), false);
  assert.equal(isLeaveRange("", ""), false);
});

test("workingDays skips weekends and only this group's holidays", () => {
  const holiday = (date: string, change: Partial<Holiday>): Holiday => ({
    id: date, date, names: { en: "x", si: "x", ta: "x" }, poya: false, categories: { public: "test" }, status: "active", ...change,
  });
  // 1 June 2099 is a Monday.
  const days = [holiday("2099-06-02", {}), holiday("2099-06-03", { poya: true }), holiday("2099-06-04", { special: { reason: "Storm", appliesTo: "Schools" } })];
  assert.equal(workingDays("2099-06-01", "2099-06-07", days, "public"), 3);
  assert.equal(workingDays("2099-06-01", "2099-06-07", days, "mercantile"), 4);
  assert.equal(workingDays("2099-06-06", "2099-06-07", days, "public"), 0);
});

test("usedDays adds one type in one year", () => {
  const entries = [entry(), entry({ id: "b", days: 0.5 }), entry({ id: "c", type: "sick" }), entry({ id: "d", start: "2098-06-01", end: "2098-06-01" })];
  assert.equal(usedDays(entries, 2099, "annual"), 2.5);
  assert.equal(usedDays(entries, 2099, "casual"), 0);
});
