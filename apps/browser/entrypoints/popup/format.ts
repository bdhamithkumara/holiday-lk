const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** For example "Fri 15 Jan 2027". */
export function formatDate(date: string): string {
  return `${formatDay(date)} ${date.slice(0, 4)}`;
}

/** For example "Fri 15 Jan". */
export function formatDay(date: string): string {
  return day.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
}

export function daysLeft(days: number): string {
  if (days === 0) return "Today";
  return days === 1 ? "1 day left" : `${days} days left`;
}
