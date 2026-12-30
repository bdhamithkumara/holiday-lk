import assert from "node:assert/strict";
import { test } from "node:test";
import { dateInColombo, daysBetween, holidayLabel, holidaysOn, monthWeeks, nextHoliday, weekdayOrder, type Category, type Holiday } from "../src/index.ts";

// Invented holidays.
function holiday(id: string, date: string, categories: Category[], status: Holiday["status"] = "active"): Holiday {
  return {
    id,
    date,
    names: { en: id, si: id, ta: id },
    poya: false,
    categories: Object.fromEntries(categories.map((c) => [c, "test"])),
    status,
  };
}

const holidays = [
  holiday("later", "2100-01-05", ["public"]),
  holiday("shared-a", "2099-12-31", ["public", "mercantile"]),
  holiday("shared-b", "2099-12-31", ["public"]),
  holiday("cancelled", "2099-12-30", ["public"], "cancelled"),
];

test("the date changes at midnight in Sri Lanka, not UTC", () => {
  assert.equal(dateInColombo(new Date("2099-12-31T18:29:59Z")), "2099-12-31");
  assert.equal(dateInColombo(new Date("2099-12-31T18:30:00Z")), "2100-01-01");
});

test("daysBetween crosses month, leap day and year boundaries", () => {
  assert.equal(daysBetween("2096-02-28", "2096-03-01"), 2);
  assert.equal(daysBetween("2099-12-31", "2100-01-01"), 1);
  assert.equal(daysBetween("2099-01-01", "2099-01-01"), 0);
});

test("nextHoliday returns every holiday on a shared date and skips cancelled ones", () => {
  const next = nextHoliday(holidays, "2099-12-29", "public");
  assert.equal(next?.date, "2099-12-31");
  assert.equal(next?.daysAway, 2);
  assert.deepEqual(next?.holidays.map((h) => h.id), ["shared-a", "shared-b"]);
});

test("nextHoliday includes today, crosses years and follows the chosen category", () => {
  assert.equal(nextHoliday(holidays, "2099-12-31", "public")?.daysAway, 0);
  assert.equal(nextHoliday(holidays, "2100-01-01", "public")?.date, "2100-01-05");
  assert.equal(nextHoliday(holidays, "2100-01-01", "mercantile"), undefined);
  assert.equal(nextHoliday([], "2099-01-01", "bank"), undefined);
});

test("holidayLabel says who a special holiday covers", () => {
  const storm = { ...holiday("Storm Day", "2099-11-28", ["public"]), special: { reason: "Storm", appliesTo: "Government offices" } };
  assert.equal(holidayLabel(storm), "Storm Day (special: Government offices)");
  assert.equal(holidayLabel(holidays[0]!), "later");
});

test("holidaysOn filters by category", () => {
  assert.deepEqual(holidaysOn(holidays, "2099-12-31", "mercantile").map((h) => h.id), ["shared-a"]);
  assert.deepEqual(holidaysOn(holidays, "2099-12-30", "public"), []);
});

test("weekdayOrder starts on the chosen day", () => {
  assert.deepEqual(weekdayOrder(1), [1, 2, 3, 4, 5, 6, 0]);
  assert.deepEqual(weekdayOrder(0), [0, 1, 2, 3, 4, 5, 6]);
});

test("monthWeeks puts every date under its weekday for every week start", () => {
  for (let weekStart = 0; weekStart < 7; weekStart++) {
    const order = weekdayOrder(weekStart);
    for (let month = 1; month <= 12; month++) {
      const weeks = monthWeeks(2028, month, weekStart);
      const dates = weeks.flat().filter((d) => d !== undefined);
      assert.equal(dates.length, new Date(Date.UTC(2028, month, 0)).getUTCDate());
      assert.deepEqual(dates, [...new Set(dates)].sort());
      for (const week of weeks) {
        assert.ok(week.some((d) => d !== undefined));
        week.forEach((d, column) => d && assert.equal(new Date(`${d}T00:00:00Z`).getUTCDay(), order[column]));
      }
    }
  }
});
