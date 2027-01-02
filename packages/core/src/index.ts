import type { Category, Holiday } from "@holiday-lk/data";

export type { Category, Holiday };

export interface NextHoliday {
  date: string;
  /** 0 means today. */
  daysAway: number;
  /** More than one when holidays share a date. */
  holidays: Holiday[];
}

const colomboDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar date in Sri Lanka as YYYY-MM-DD, whatever the device's time zone. */
export function dateInColombo(now: Date = new Date()): string {
  const parts = Object.fromEntries(colomboDate.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * Whether people in this group get the day off. Shop and office workers also get Poya days, under a separate rule from
 * the mercantile list.
 */
export function isDayOff(h: Holiday, category: Category): boolean {
  return h.status === "active" && (h.categories[category] !== undefined || (category === "mercantile" && h.poya));
}

/** The types shown next to a holiday, as in a printed calendar. */
export function holidayTypes({ poya, categories }: Holiday): string[] {
  return [
    ...(poya ? ["Poya"] : []),
    ...(categories.public ? ["Public"] : []),
    ...(categories.bank ? ["Bank"] : []),
    ...(categories.mercantile ? ["Mercantile"] : []),
  ];
}

export function holidaysOn(holidays: readonly Holiday[], date: string, category: Category): Holiday[] {
  return holidays.filter((h) => h.date === date && isDayOff(h, category));
}

/** The English name. A special holiday also says who it covers, because it may not be everyone. */
export function holidayLabel({ names, special }: Holiday): string {
  return special ? `${names.en} (special: ${special.appliesTo})` : names.en;
}

/** The next holiday on or after `from`, or undefined when the data has none. */
export function nextHoliday(holidays: readonly Holiday[], from: string, category: Category): NextHoliday | undefined {
  let date: string | undefined;
  for (const h of holidays) {
    if (h.date < from || !isDayOff(h, category)) continue;
    if (date === undefined || h.date < date) date = h.date;
  }
  if (date === undefined) return undefined;
  return { date, daysAway: daysBetween(from, date), holidays: holidaysOn(holidays, date, category) };
}

/** The weekday of each calendar column, 0 for Sunday, when the week starts on `weekStart`. */
export function weekdayOrder(weekStart: number): number[] {
  return Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);
}

/** The weeks of a month (1 to 12) as YYYY-MM-DD dates. Empty cells are undefined. */
export function monthWeeks(year: number, month: number, weekStart: number): (string | undefined)[][] {
  const blanks = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() - weekStart + 7) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  return Array.from({ length: Math.ceil((blanks + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, column) => {
      const day = week * 7 + column - blanks + 1;
      return day >= 1 && day <= days ? prefix + String(day).padStart(2, "0") : undefined;
    }),
  );
}

export interface LeaveOption {
  /** Working days to take as leave. */
  leave: string[];
  start: string;
  end: string;
  /** Days off in a row, leave included. */
  days: number;
}

export interface LongBreak {
  /** The days off in a row without leave. */
  start: string;
  end: string;
  days: number;
  holidays: Holiday[];
  /** The least leave that gives a longer break. Several when they are equally good. */
  options: LeaveOption[];
}

const LONG_WEEKEND_DAYS = 3;
const MIN_DAYS_WITH_LEAVE = 4;
const MAX_LEAVE = 2;

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export function isWeekend(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

function samePlan(a: LeaveOption[], b: LeaveOption[]): boolean {
  return a.length === 1 && b.length === 1 && a[0]?.start === b[0]?.start && a[0]?.end === b[0]?.end;
}

/**
 * Long weekends from `from` onwards, and the leave that makes them longer. Saturday and Sunday count as days off.
 * Special holidays are left out because they may not cover everyone.
 */
export function longBreaks(holidays: readonly Holiday[], from: string, category: Category): LongBreak[] {
  const usable = holidays.filter((h) => isDayOff(h, category) && !h.special);
  const dates = new Set(usable.map((h) => h.date));
  const isOff = (date: string) => isWeekend(date) || dates.has(date);

  /** Moves from a day off to the last day off in that direction, using up to `leave` working days. */
  function stretch(edge: string, step: 1 | -1, leave: number) {
    const taken: string[] = [];
    for (;;) {
      const next = addDays(edge, step);
      if (!isOff(next)) {
        if (taken.length === leave) return { edge, taken };
        taken.push(next);
      }
      edge = next;
    }
  }

  function bestOptions(start: string, end: string): LeaveOption[] {
    for (let leave = 1; leave <= MAX_LEAVE; leave++) {
      const options: LeaveOption[] = [];
      for (let before = leave; before >= 0; before--) {
        const left = stretch(start, -1, before);
        const right = stretch(end, 1, leave - before);
        const taken = [...left.taken, ...right.taken].sort();
        if (taken.some((date) => date < from)) continue;
        options.push({ leave: taken, start: left.edge, end: right.edge, days: daysBetween(left.edge, right.edge) + 1 });
      }
      const longest = Math.max(0, ...options.map((o) => o.days));
      if (longest >= MIN_DAYS_WITH_LEAVE) return options.filter((o) => o.days === longest);
    }
    return [];
  }

  const breaks: LongBreak[] = [];
  let done = "";
  for (const date of [...dates].sort()) {
    if (date < from || date <= done || isWeekend(date)) continue;
    const start = stretch(date, -1, 0).edge;
    const end = stretch(date, 1, 0).edge;
    done = end;
    const days = daysBetween(start, end) + 1;
    const options = bestOptions(start, end);
    if (days < LONG_WEEKEND_DAYS && options.length === 0) continue;
    const inBreak = usable.filter((h) => h.date >= start && h.date <= end);
    const previous = breaks.at(-1);
    if (previous && days < LONG_WEEKEND_DAYS && samePlan(previous.options, options)) {
      previous.holidays.push(...inBreak); // The same leave joins both holidays, so show it once.
      continue;
    }
    breaks.push({ start, end, days, options, holidays: inBreak });
  }
  return breaks;
}
