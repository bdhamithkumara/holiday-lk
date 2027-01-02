import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import type { Holiday } from "@holiday-lk/data";
import { changes, DATA_URL, merge, restore, update } from "../src/online.ts";

// Invented holidays.
const holiday = (id: string, date: string): Holiday => ({
  id, date, names: { en: id, si: id, ta: id }, poya: false, categories: { public: "test" }, status: "active",
});
const builtIn = { years: [2098, 2099], holidays: [holiday("old-98", "2098-01-01"), holiday("old-99", "2099-01-01")] };
const online = (change: object = {}) => ({
  schemaVersion: 1, years: [2099, 2100], uncheckedYears: [] as number[],
  holidays: [holiday("new-99", "2099-02-02"), holiday("new-100", "2100-01-01")], ...change,
});
const ids = (set?: { holidays: readonly Holiday[] }) => set?.holidays.map((h) => h.id);
const start = restore(undefined, builtIn, "1.0.0");
const respond = (reply: () => Response) => mock.method(globalThis, "fetch", async () => reply());
afterEach(() => mock.restoreAll());

test("merge replaces checked years, adds new ones and keeps the rest", () => {
  const next = merge(start, online(), 5);
  assert.deepEqual(ids(next), ["old-98", "new-99", "new-100"]);
  assert.deepEqual(next?.years, [2098, 2099, 2100]);
});

test("merge ignores years that nobody has checked", () => {
  assert.deepEqual(ids(merge(start, online({ uncheckedYears: [2099] }), 5)), ["old-98", "old-99", "new-100"]);
});

test("merge rejects broken files", () => {
  const bad = holiday("bad", "2100-02-30");
  const broken = [null, [], "text", online({ schemaVersion: 2 }), online({ uncheckedYears: undefined }), online({ holidays: [] }),
    online({ holidays: [holiday("only-99", "2099-01-01")] }), online({ holidays: [holiday("a", "2099-01-01"), bad] }),
    online({ holidays: [holiday("a", "2099-01-01"), { ...holiday("b", "2100-01-01"), names: { en: "b" } }] }),
    online({ holidays: [holiday("a", "2099-01-01"), { ...holiday("b", "2100-01-01"), special: { reason: "Storm" } }] })];
  for (const file of broken) assert.equal(merge(start, file, 5), undefined);
});

test("restore uses saved holidays only from the same app version", () => {
  const saved = JSON.parse(JSON.stringify(merge(start, online(), 5)));
  assert.deepEqual(restore(saved, builtIn, "1.0.0"), saved);
  assert.deepEqual(ids(restore(saved, builtIn, "1.0.1")), ["old-98", "old-99"]);
  assert.deepEqual(ids(restore({ ...saved, holidays: "broken" }, builtIn, "1.0.0")), ["old-98", "old-99"]);
});

test("update downloads at most every six hours", async () => {
  const hour = 3_600_000;
  const fetch = respond(() => Response.json(online()));
  const first = await update(start, 100 * hour);
  assert.deepEqual(ids(first), ["old-98", "new-99", "new-100"]);
  assert.equal(fetch.mock.calls[0]?.arguments[0], DATA_URL);
  assert.equal(await update(first!, 105 * hour), undefined);
  assert.equal(fetch.mock.callCount(), 1);
  assert.ok(await update(first!, 106 * hour));
  assert.ok(await update(first!, 99 * hour), "checks again when the clock was moved back");
});

test("update keeps the current holidays when the download fails", async () => {
  respond(() => { throw new TypeError("offline"); });
  assert.equal(await update(start), undefined);
  mock.restoreAll();
  respond(() => new Response("not found", { status: 404 }));
  assert.equal(await update(start), undefined);
  mock.restoreAll();
  respond(() => new Response("<html>"));
  assert.equal(await update(start), undefined);
});

const set = (...holidays: Holiday[]) => ({ years: [2099], holidays });
const news = (before: Holiday[], after: Holiday[], today = "2099-06-01") =>
  changes(set(...before), set(...after), today, "public").map((c) => [c.kind, c.holiday.id, c.holiday.date, c.previousDate]);
const storm = (appliesTo: string): Holiday => ({ ...holiday("storm", "2099-06-02"), special: { reason: "Storm", appliesTo } });

test("changes finds added and moved holidays", () => {
  const a = holiday("a", "2099-07-01");
  assert.deepEqual(news([a], [a]), []);
  assert.deepEqual(news([a], [a, storm("Government offices")]), [["added", "storm", "2099-06-02", undefined]]);
  assert.deepEqual(news([a], [holiday("a", "2099-07-05")]), [["moved", "a", "2099-07-05", "2099-07-01"]]);
});

test("changes ignores past days, bank-only entries, new years and renamed entries", () => {
  const a = holiday("a", "2099-07-01");
  const bank: Holiday = { ...holiday("bank", "2099-07-09"), categories: { bank: "test" } };
  assert.deepEqual(news([a], [a, storm("Everyone")], "2099-06-03"), []);
  assert.deepEqual(news([a], [a, bank]), []);
  assert.deepEqual(news([a], [holiday("renamed", "2099-07-01")]), []);
  assert.deepEqual(changes(set(a), { years: [2099, 2100], holidays: [a, holiday("b", "2100-01-01")] }, "2099-06-01", "public"), []);
});

test("changes reports a day that is extended from some people to everyone", () => {
  const everyone = { ...holiday("all", "2099-06-02") };
  assert.deepEqual(news([storm("Schools")], [storm("Schools"), everyone]), [["added", "all", "2099-06-02", undefined]]);
  assert.deepEqual(news([everyone], [everyone, storm("Schools")]), []);
});

test("changes follows the chosen group, and a category added later is not news", () => {
  const a = holiday("a", "2099-07-01");
  const withShops: Holiday = { ...a, categories: { public: "test", mercantile: "test" } };
  const shopsOnly: Holiday = { ...holiday("shops", "2099-07-03"), categories: { mercantile: "test" } };
  const forShops = (before: Holiday[], after: Holiday[]) => changes(set(...before), set(...after), "2099-06-01", "mercantile").map((c) => c.holiday.id);
  assert.deepEqual(forShops([a], [a, storm("Government offices")]), []);
  assert.deepEqual(forShops([a], [withShops]), []);
  assert.deepEqual(forShops([a], [a, shopsOnly]), ["shops"]);
});
