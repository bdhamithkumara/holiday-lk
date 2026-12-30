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

export function holidaysOn(holidays: readonly Holiday[], date: string, category: Category): Holiday[] {
  return holidays.filter((h) => h.status === "active" && h.date === date && h.categories[category] !== undefined);
}

/** The English name. A special holiday also says who it covers, because it may not be everyone. */
export function holidayLabel({ names, special }: Holiday): string {
  return special ? `${names.en} (special: ${special.appliesTo})` : names.en;
}

/** The next holiday on or after `from`, or undefined when the data has none. */
export function nextHoliday(holidays: readonly Holiday[], from: string, category: Category): NextHoliday | undefined {
  let date: string | undefined;
  for (const h of holidays) {
    if (h.status !== "active" || h.categories[category] === undefined || h.date < from) continue;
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
