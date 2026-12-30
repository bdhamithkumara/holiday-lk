import { daysBetween, holidayLabel, monthWeeks, weekdayOrder, type Holiday } from "@holiday-lk/core";
import { daysLeft, formatDay } from "./format";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

interface Props {
  year: number;
  weekStart: number;
  today: string;
  holidays: readonly Holiday[];
}

const isShown = (h: Holiday) => h.poya || h.categories.public !== undefined;

export function YearView(props: Props) {
  return (
    <div className="months">
      {MONTHS.map((name, index) => (
        <Month key={name} {...props} month={index + 1} />
      ))}
    </div>
  );
}

export function MonthView(props: Props & { month: number }) {
  const { year, month, today, holidays } = props;
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const inMonth = holidays.filter((h) => isShown(h) && h.date.startsWith(prefix)).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="card month-view">
      <Month {...props} />
      <ul>
        {inMonth.map((h) => (
          <li key={h.id}>
            <strong>{formatDay(h.date)}</strong> {holidayLabel(h)}
            {h.date >= today && <small> ({daysLeft(daysBetween(today, h.date))})</small>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Month({ year, month, weekStart, today, holidays }: Props & { month: number }) {
  return (
    <table className="card">
      <caption>{MONTHS[month - 1]}</caption>
      <thead>
        <tr>
          {weekdayOrder(weekStart).map((day) => (
            <th key={day} scope="col" aria-label={WEEKDAYS[day]}>
              {WEEKDAYS[day]?.[0]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthWeeks(year, month, weekStart).map((week, row) => (
          <tr key={row}>
            {week.map((date, column) => (
              <td key={column}>
                {date && <Day date={date} isToday={date === today} holidays={holidays.filter((h) => h.date === date && isShown(h))} />}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Day({ date, isToday, holidays }: { date: string; isToday: boolean; holidays: Holiday[] }) {
  const names = holidays.map(holidayLabel).join(", ");
  const kind = names && (holidays.some((h) => h.poya) ? "poya" : "holiday");
  return (
    <span
      className={["day", kind, isToday && "today"].filter(Boolean).join(" ")}
      title={names || undefined}
      aria-current={isToday ? "date" : undefined}
    >
      {Number(date.slice(8))}
      {names && <span className="hidden"> {names}</span>}
    </span>
  );
}
