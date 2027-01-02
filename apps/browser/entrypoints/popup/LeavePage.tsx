import type { Category, Holiday } from "@holiday-lk/core";
import {
  isDayCount, isLeaveRange, LEAVE_TYPES, readLeave, usedDays, workingDays, type LeaveBook, type LeaveEntry, type LeaveType,
} from "@holiday-lk/core/leave";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { browser } from "wxt/browser";
import { formatDay, plural } from "./format";
import { changeLeave, replaceLeave, useLeave } from "./useLeave";

/** Opens this page in a tab, because choosing a file can close a popup. */
export const RESTORE_HASH = "#restore";
const MAX_BACKUP_BYTES = 2_000_000;
const TYPE_NAMES: Record<LeaveType, string> = { annual: "Annual", casual: "Casual", sick: "Sick" };

interface Props {
  holidays: readonly Holiday[];
  category: Category;
  today: string;
}

export function LeavePage({ holidays, category, today }: Props) {
  const leave = useLeave();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [message, setMessage] = useState("");

  if (leave.state === "loading") return null;
  if (leave.state === "broken") {
    return (
      <div className="leave-page">
        <p role="alert">Your leave records could not be read. Nothing was deleted. You can restore a backup.</p>
        <Backup today={today} onMessage={setMessage} />
        <p role="status">{message}</p>
      </div>
    );
  }

  const { book } = leave;
  const years = [thisYear, ...book.entries.map((e) => Number(e.start.slice(0, 4)))];
  const entries = book.entries.filter((e) => e.start.startsWith(`${year}-`)).sort((a, b) => b.start.localeCompare(a.start));
  const save = (change: (book: LeaveBook) => LeaveBook) =>
    changeLeave(change).then(
      () => setMessage(""),
      (error) => {
        console.error("Could not save leave", error);
        setMessage("Could not save. Please try again.");
      },
    );

  return (
    <div className="leave-page">
      <div className="leave-year">
        <button type="button" className="arrow" aria-label="Previous year" disabled={year <= Math.min(...years)} onClick={() => setYear(year - 1)}>
          ‹
        </button>
        <h1>{year}</h1>
        <button type="button" className="arrow" aria-label="Next year" disabled={year >= Math.max(...years)} onClick={() => setYear(year + 1)}>
          ›
        </button>
      </div>
      <div className="balances">
        {LEAVE_TYPES.map((type) => (
          <Balance
            key={type}
            type={type}
            used={usedDays(book.entries, year, type)}
            allowance={book.allowance[type]}
            onAllowance={(days) => save((b) => ({ ...b, allowance: { ...b.allowance, [type]: days } }))}
          />
        ))}
      </div>
      <AddLeave
        holidays={holidays}
        category={category}
        today={today}
        onAdd={(entry) => {
          setYear(Number(entry.start.slice(0, 4)));
          void save((b) => ({ ...b, entries: [...b.entries, entry] }));
        }}
      />
      {entries.length === 0 ? (
        <p className="card leave-list">No leave saved for {year}.</p>
      ) : (
        <ul className="card leave-list" tabIndex={0} aria-label={`Leave in ${year}`}>
          {entries.map((e) => (
            <li key={e.id}>
              <span>{e.start === e.end ? formatDay(e.start) : `${formatDay(e.start)} to ${formatDay(e.end)}`}</span>
              <span>{TYPE_NAMES[e.type]}</span>
              <span>{plural(e.days)}</span>
              <button
                type="button"
                aria-label={`Remove ${TYPE_NAMES[e.type]} leave on ${formatDay(e.start)}`}
                onClick={() => save((b) => ({ ...b, entries: b.entries.filter((other) => other.id !== e.id) }))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <Backup book={book} today={today} onMessage={setMessage} />
      <p role="status">{message}</p>
    </div>
  );
}

interface BalanceProps {
  type: LeaveType;
  used: number;
  allowance?: number;
  onAllowance: (days: number | undefined) => void;
}

function Balance({ type, used, allowance, onAllowance }: BalanceProps) {
  // Only set while typing, so a half-typed number is not replaced by the saved one.
  const [text, setText] = useState<string>();
  const left = allowance === undefined ? undefined : allowance - used;

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const { value, validity } = event.target;
    setText(value);
    const days = value === "" ? undefined : Number(value);
    if (!validity.badInput && (days === undefined || isDayCount(days))) onAllowance(days);
  }

  return (
    <section className="card balance">
      <h2>{TYPE_NAMES[type]}</h2>
      <strong>{left === undefined ? `${plural(used)} used` : left < 0 ? `${plural(-left)} over` : `${plural(left)} left`}</strong>
      {left !== undefined && <small>{plural(used)} used</small>}
      <label>
        Days a year
        <input type="number" min="0" max="366" step="0.5" value={text ?? allowance ?? ""} onChange={onChange} onBlur={() => setText(undefined)} />
      </label>
    </section>
  );
}

function AddLeave({ holidays, category, today, onAdd }: Props & { onAdd: (entry: LeaveEntry) => void }) {
  const [type, setType] = useState<LeaveType>("annual");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  // Undefined means "use the counted days".
  const [typedDays, setTypedDays] = useState<string>();

  const isRange = isLeaveRange(start, end);
  const counted = isRange ? workingDays(start, end, holidays, category) : 0;
  const days = typedDays === undefined ? counted : Number(typedDays);
  const canAdd = isRange && isDayCount(days) && days > 0;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canAdd) return;
    onAdd({ id: crypto.randomUUID(), type, start, end, days });
    setTypedDays(undefined);
  }

  let hint = "Weekends and your holidays are not counted. Change Days if you need to, for example 0.5 for a half day.";
  if (!isRange) hint = start && end && start <= end ? "Add leave for each year separately." : "Choose a first day, and a last day on or after it.";
  else if (counted === 0 && typedDays === undefined) hint = "This is already a day off. If you work on it, enter the days yourself.";

  return (
    <form className="card add-leave" onSubmit={onSubmit}>
      <label>
        Type
        <select value={type} onChange={(event) => setType(LEAVE_TYPES.find((t) => t === event.target.value) ?? type)}>
          {LEAVE_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_NAMES[t]}
            </option>
          ))}
        </select>
      </label>
      <label>
        First day
        <input
          type="date"
          value={start}
          onChange={(event) => {
            const date = event.target.value;
            setStart(date);
            if (date > end || start === end) setEnd(date);
            setTypedDays(undefined);
          }}
        />
      </label>
      <label>
        Last day
        <input
          type="date"
          min={start}
          value={end}
          onChange={(event) => {
            setEnd(event.target.value);
            setTypedDays(undefined);
          }}
        />
      </label>
      <label>
        Days
        <input type="number" min="0" max="366" step="0.5" value={typedDays ?? counted} onChange={(event) => setTypedDays(event.target.value)} />
      </label>
      <button type="submit" disabled={!canAdd}>
        Add
      </button>
      <small>{hint}</small>
    </form>
  );
}

function Backup({ book, today, onMessage }: { book?: LeaveBook; today: string; onMessage: (message: string) => void }) {
  const isTab = location.hash === RESTORE_HASH;
  const isEmpty = !book || (book.entries.length === 0 && Object.values(book.allowance).every((days) => days === undefined));

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(book, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `holiday-lk-leave-${today}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function restore(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const restored = file.size <= MAX_BACKUP_BYTES ? readLeave(JSON.parse(await file.text())) : undefined;
      if (!restored) {
        onMessage("This is not a HolidayLK leave backup. Nothing was changed.");
        return;
      }
      if (!isEmpty && !confirm("Replace the leave saved here with the backup?")) return;
      await replaceLeave(restored);
      onMessage("Backup restored.");
    } catch (error) {
      console.error("Could not restore", error);
      onMessage("Could not read this file. Nothing was changed.");
    } finally {
      input.value = ""; // So the same file can be chosen again.
    }
  }

  return (
    <div className="backup">
      <p>Saved only in this browser. Removing HolidayLK deletes it, so save a backup.</p>
      <button type="button" disabled={isEmpty} onClick={download}>
        Save backup
      </button>
      {isTab ? (
        <label>
          Choose a backup to restore
          <input type="file" accept=".json,application/json" onChange={restore} />
        </label>
      ) : (
        <button type="button" onClick={() => void browser.tabs.create({ url: browser.runtime.getURL("/popup.html") + RESTORE_HASH })}>
          Restore backup
        </button>
      )}
    </div>
  );
}
