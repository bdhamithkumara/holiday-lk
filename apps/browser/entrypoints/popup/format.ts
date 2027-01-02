import type { Category } from "@holiday-lk/core";

const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** For example "Fri 15 Jan 2027". */
export function formatDate(date: string): string {
  return `${formatDay(date)} ${date.slice(0, 4)}`;
}

/** For example "Fri 15 Jan". */
export function formatDay(date: string): string {
  return day.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
}

export const CATEGORY_NAMES: Record<Category, { name: string; who: string }> = {
  public: { name: "Public holidays", who: "Government offices and schools" },
  bank: { name: "Bank holidays", who: "Banks" },
  mercantile: { name: "Mercantile and Poya days", who: "Most private offices and shops" },
};

export const plural = (days: number) => (days === 1 ? "1 day" : `${days} days`);

export function daysLeft(days: number): string {
  if (days === 0) return "Today";
  return `${plural(days)} left`;
}
