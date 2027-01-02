import { addDays, isDayOff, isWeekend, type Category, type Holiday } from "./index.ts";

export const LEAVE_TYPES = ["annual", "casual", "sick"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

/** There is no reason field, so nobody saves medical details here. */
export interface LeaveEntry {
  id: string;
  type: LeaveType;
  start: string;
  /** The last day of leave, in the same year as `start`. */
  end: string;
  /** Working days used. Can be a half. */
  days: number;
}

export interface LeaveBook {
  version: 1;
  /** Days the user gets each year. Missing when they have not said. */
  allowance: Partial<Record<LeaveType, number>>;
  entries: LeaveEntry[];
}

export const EMPTY_BOOK: LeaveBook = { version: 1, allowance: {}, entries: [] };

const MAX_ENTRIES = 5000;

type Fields = Record<string, unknown>;
const isObject = (v: unknown): v is Fields => typeof v === "object" && v !== null && !Array.isArray(v);

/** Whole or half days, up to a full year. */
export function isDayCount(v: unknown): v is number {
  return typeof v === "number" && v >= 0 && v <= 366 && Number.isInteger(v * 2);
}

function isDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const time = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === v;
}

/** The first and last day must be real dates, in order and in one year, because allowances are yearly. */
export function isLeaveRange(start: unknown, end: unknown): boolean {
  return isDate(start) && isDate(end) && start <= end && start.slice(0, 4) === end.slice(0, 4);
}

/** Reads saved records or a backup file. Returns undefined when any part is wrong, so nothing is lost silently. */
export function readLeave(v: unknown): LeaveBook | undefined {
  if (!isObject(v) || v.version !== 1 || !isObject(v.allowance) || !Array.isArray(v.entries)) return undefined;
  if (v.entries.length > MAX_ENTRIES) return undefined;
  const allowance: LeaveBook["allowance"] = {};
  for (const type of LEAVE_TYPES) {
    const days = v.allowance[type];
    if (days === undefined) continue;
    if (!isDayCount(days)) return undefined;
    allowance[type] = days;
  }
  const entries: LeaveEntry[] = [];
  const ids = new Set<string>();
  for (const e of v.entries as unknown[]) {
    if (!isObject(e) || typeof e.id !== "string" || e.id.length === 0 || e.id.length > 100 || ids.has(e.id)) return undefined;
    const type = LEAVE_TYPES.find((t) => t === e.type);
    if (!type || !isLeaveRange(e.start, e.end) || !isDayCount(e.days) || e.days === 0) return undefined;
    ids.add(e.id);
    entries.push({ id: e.id, type, start: e.start as string, end: e.end as string, days: e.days });
  }
  return { version: 1, allowance, entries };
}

/** Days from `start` to `end` that are not a weekend or a holiday for this group. Special holidays may not cover everyone. */
export function workingDays(start: string, end: string, holidays: readonly Holiday[], category: Category): number {
  const off = new Set(holidays.filter((h) => isDayOff(h, category) && !h.special).map((h) => h.date));
  let count = 0;
  for (let date = start; date <= end; date = addDays(date, 1)) {
    if (!isWeekend(date) && !off.has(date)) count++;
  }
  return count;
}

export function usedDays(entries: readonly LeaveEntry[], year: number, type: LeaveType): number {
  return entries.filter((e) => e.type === type && e.start.startsWith(`${year}-`)).reduce((sum, e) => sum + e.days, 0);
}
