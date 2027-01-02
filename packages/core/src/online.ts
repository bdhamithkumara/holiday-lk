import type { Category, Holiday } from "@holiday-lk/data";
import { isDayOff } from "./index.ts";

export const DATA_URL = "https://bdhamithkumara.github.io/holiday-lk-data/v1/holidays.json";

const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const TIMEOUT_MS = 10_000;

export interface HolidaySet {
  years: readonly number[];
  holidays: readonly Holiday[];
}

/** What an app keeps between runs. */
export interface SavedHolidays extends HolidaySet {
  appVersion: string;
  /** Time of the last successful check, or 0. */
  checkedAt: number;
}

type Fields = Record<string, unknown>;
const isObject = (v: unknown): v is Fields => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
const isYears = (v: unknown): v is number[] => Array.isArray(v) && v.every((y) => Number.isInteger(y));

function isDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const date = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === v;
}

function isHoliday(v: unknown): v is Holiday {
  if (!isObject(v) || !isObject(v.names) || !isObject(v.categories)) return false;
  const { names, categories, special } = v;
  return (
    isText(v.id) &&
    isDate(v.date) &&
    [names.en, names.si, names.ta].every(isText) &&
    typeof v.poya === "boolean" &&
    v.status === "active" &&
    Object.values(categories).every(isText) &&
    (special === undefined || (isObject(special) && isText(special.reason) && isText(special.appliesTo)))
  );
}

/** Every year must have holidays, and every holiday must belong to a listed year. */
function readSet(v: Fields): HolidaySet | undefined {
  const { years, holidays } = v;
  if (!isYears(years) || !Array.isArray(holidays) || !holidays.every(isHoliday)) return undefined;
  const found = new Set(holidays.map((h) => yearOf(h)));
  if (found.size !== years.length || !years.every((y) => found.has(y))) return undefined;
  return { years, holidays };
}

const yearOf = (h: Holiday) => Number(h.date.slice(0, 4));

/** Returns the saved holidays, or the built-in ones when nothing usable was saved by this app version. */
export function restore(saved: unknown, builtIn: HolidaySet, appVersion: string): SavedHolidays {
  if (isObject(saved) && saved.appVersion === appVersion && typeof saved.checkedAt === "number") {
    const set = readSet(saved);
    if (set) return { ...set, appVersion, checkedAt: saved.checkedAt };
  }
  return { years: builtIn.years, holidays: builtIn.holidays, appVersion, checkedAt: 0 };
}

/** Replaces each year that a second person has checked. Other years stay as they are. */
export function merge(current: SavedHolidays, online: unknown, now: number): SavedHolidays | undefined {
  if (!isObject(online) || online.schemaVersion !== 1 || !isYears(online.uncheckedYears)) return undefined;
  const set = readSet(online);
  if (!set) return undefined;
  const unchecked = new Set(online.uncheckedYears);
  const replaced = new Set(set.years.filter((y) => !unchecked.has(y)));
  return {
    appVersion: current.appVersion,
    checkedAt: now,
    years: [...new Set([...current.years, ...replaced])].sort((a, b) => a - b),
    holidays: [
      ...current.holidays.filter((h) => !replaced.has(yearOf(h))),
      ...set.holidays.filter((h) => replaced.has(yearOf(h))),
    ],
  };
}

/** True when the last successful check is old, or the clock was moved back. */
export function isDue({ checkedAt }: SavedHolidays, now = Date.now()): boolean {
  const age = now - checkedAt;
  return age < 0 || age >= CHECK_EVERY_MS;
}

/** Checks online when the last check is old. Returns undefined when there is nothing new to save. */
export async function update(current: SavedHolidays, now = Date.now()): Promise<SavedHolidays | undefined> {
  if (!isDue(current, now)) return undefined;
  try {
    const response = await fetch(DATA_URL, { cache: "no-cache", credentials: "omit", signal: AbortSignal.timeout(TIMEOUT_MS) });
    return response.ok ? merge(current, await response.json(), now) : undefined;
  } catch {
    return undefined; // Offline or a broken file: keep the current holidays and try again later.
  }
}

export interface HolidayChange {
  kind: "added" | "moved";
  holiday: Holiday;
  /** Only for "moved". */
  previousDate?: string;
}

/**
 * Days off for this group that an update added or moved, from `today` onwards. Years that are new in `after` are left
 * out, because a normal yearly list is not news. So is a category added later to a holiday we already had.
 */
export function changes(before: HolidaySet, after: HolidaySet, today: string, category: Category): HolidayChange[] {
  const daysOff = (set: HolidaySet) => set.holidays.filter((h) => isDayOff(h, category) && before.years.includes(yearOf(h)));
  const old = daysOff(before);
  // Already a day off for the same people, so a renamed or second entry is not news.
  const isCovered = (h: Holiday) =>
    old.some((o) => o.date === h.date && (!o.special || o.special.appliesTo === h.special?.appliesTo));

  const found: HolidayChange[] = [];
  for (const h of daysOff(after)) {
    const previous = before.holidays.find((o) => o.id === h.id);
    if (previous && previous.date !== h.date) {
      if (h.date >= today || previous.date >= today) found.push({ kind: "moved", holiday: h, previousDate: previous.date });
    } else if (!previous && h.date >= today && !isCovered(h)) {
      found.push({ kind: "added", holiday: h });
    }
  }
  return found;
}
