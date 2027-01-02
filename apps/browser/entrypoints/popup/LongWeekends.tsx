import { daysBetween, holidayLabel, longBreaks, type Category, type Holiday, type LongBreak } from "@holiday-lk/core";
import { daysLeft, formatDate, formatDay, plural } from "./format";

const LONG_WEEKEND_DAYS = 3;

interface Props {
  holidays: readonly Holiday[];
  category: Category;
  today: string;
  showLeave: boolean;
  onShowLeave: (show: boolean) => void;
}

export function LongWeekends({ holidays, category, today, showLeave, onShowLeave }: Props) {
  const breaks = longBreaks(holidays, today, category).filter((b) => showLeave || b.days >= LONG_WEEKEND_DAYS);
  return (
    <>
      <label className="leave-choice">
        <input type="checkbox" checked={showLeave} onChange={(event) => onShowLeave(event.target.checked)} /> Show ideas with leave
      </label>
      {breaks.length === 0 ? (
        <p className="card break-list">No coming long weekends in the data yet.</p>
      ) : (
        <div className="card break-list" tabIndex={0} role="region" aria-label="Long weekends">
          <table>
            <thead>
              <tr>
                <th scope="col">Holiday</th>
                <th scope="col">Days off</th>
                {showLeave && <th scope="col">If you take leave</th>}
              </tr>
            </thead>
            <tbody>
              {breaks.map((b) => (
                <Row key={b.start} item={b} today={today} showLeave={showLeave} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="note">Counts Saturday and Sunday as days off. Your workplace may give different days.</p>
    </>
  );
}

function Row({ item, today, showLeave }: { item: LongBreak; today: string; showLeave: boolean }) {
  // A break can also list later holidays that only leave would join to it.
  const holidays = showLeave ? item.holidays : item.holidays.filter((h) => h.date <= item.end);
  const first = holidays[0]?.date ?? item.start;
  return (
    <tr>
      <td>
        {holidays.map(holidayLabel).join(", ")}
        <small>
          {formatDate(first)} ({daysLeft(daysBetween(today, first))})
        </small>
      </td>
      <td>
        {plural(item.days)}
        {item.days > 1 && <small>{formatDay(item.start)} to {formatDay(item.end)}</small>}
      </td>
      {showLeave && (
        <td>
          {item.options.map((option) => (
            <div key={option.start}>
              {option.leave.map(formatDay).join(" and ")} off = {option.days} days
            </div>
          ))}
        </td>
      )}
    </tr>
  );
}
