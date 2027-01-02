import { daysBetween, holidayLabel, holidayTypes, isDayOff, monthWeeks, weekdayOrder, type Category, type Holiday } from "@holiday-lk/core";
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
  /** Holidays outside this group are shown, but only as an outline. */
  category: Category;
  /** The date the user clicked in the year. */
  picked?: string;
  /** Makes the dates clickable. */
  onPick?: (date: string) => void;
}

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
  const { year, month, today, holidays, category, picked } = props;
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const inMonth = holidays.filter((h) => h.date.startsWith(prefix)).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="card month-view">
      <Month {...props} />
      <ul>
        {inMonth.map((h) => (
          <li key={h.id} className={h.date === picked ? "picked" : undefined}>
            <strong>{formatDay(h.date)}</strong> {holidayLabel(h)}
            <span className="types">
              {holidayTypes(h).map((type) => (
                <b key={type}>{type}</b>
              ))}
              {!isDayOff(h, category) && <small>Not in your holidays</small>}
              {h.date >= today && <small className="left">{daysLeft(daysBetween(today, h.date))}</small>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Month({ year, month, weekStart, today, holidays, category, picked, onPick }: Props & { month: number }) {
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
                {date && (
                  <Day
                    date={date}
                    isToday={date === today}
                    isPicked={date === picked}
                    holidays={holidays.filter((h) => h.date === date)}
                    category={category}
                    onPick={onPick}
                  />
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface DayProps {
  date: string;
  isToday: boolean;
  isPicked: boolean;
  holidays: Holiday[];
  category: Category;
  onPick?: (date: string) => void;
}

function Day({ date, isToday, isPicked, holidays, category, onPick }: DayProps) {
  const isMine = holidays.some((h) => isDayOff(h, category));
  const names = holidays.map((h) => `${holidayLabel(h)} (${holidayTypes(h).join(", ")})`).join(", ") + (holidays.length > 0 && !isMine ? ". Not in your holidays" : "");
  const kind = names && (holidays.some((h) => h.poya) ? "poya" : "holiday");
  const look = {
    className: ["day", kind, kind && !isMine && "other", isToday && "today", isPicked && "picked"].filter(Boolean).join(" "),
    title: names || undefined,
    "aria-current": isToday ? ("date" as const) : undefined,
  };
  const content = (
    <>
      {Number(date.slice(8))}
      {names && <span className="hidden"> {names}</span>}
    </>
  );
  if (!onPick) return <span {...look}>{content}</span>;
  // One Tab stop a month is enough, because every date opens the same month.
  return (
    <button type="button" {...look} tabIndex={date.endsWith("-01") ? 0 : -1} onClick={() => onPick(date)}>
      {content}
    </button>
  );
}
