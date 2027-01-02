import { dateInColombo, holidayLabel, isDayOff, nextHoliday, type Category, type Holiday } from "@holiday-lk/core";
import type { HolidaySet } from "@holiday-lk/core/online";
import * as builtIn from "@holiday-lk/data";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { CATEGORIES, CHECK_NOW, readHolidays, SAVED_KEY } from "../../holidays";
import { MONTHS, MonthView, WEEKDAYS, YearView } from "./Calendar";
import { CATEGORY_NAMES, daysLeft, formatDate } from "./format";
import { LeavePage, RESTORE_HASH } from "./LeavePage";
import { LongWeekends } from "./LongWeekends";
import { useSettings } from "./settings";
import { SettingsPage } from "./SettingsPage";
import "./style.css";

const REFRESH_MS = 60_000;
const PAGES = { calendar: "Calendar", breaks: "Long weekends", leave: "My leave", settings: "Settings" };
type Page = keyof typeof PAGES;

function useToday(): string {
  const [today, setToday] = useState(() => dateInColombo());
  useEffect(() => {
    const timer = setInterval(() => setToday(dateInColombo()), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  return today;
}

/** The background script does the downloading, so this only reads what it saved. */
function useHolidays(): HolidaySet {
  const [data, setData] = useState<HolidaySet>(builtIn);
  useEffect(() => {
    const load = () =>
      readHolidays().then(setData, (error) => console.error("Could not load saved holidays", error));
    const onChange = (changed: Record<string, unknown>) => {
      if (SAVED_KEY in changed) void load();
    };
    browser.storage.local.onChanged.addListener(onChange);
    void load();
    browser.runtime.sendMessage(CHECK_NOW).catch((error) => console.error("Could not check for new holidays", error));
    return () => browser.storage.local.onChanged.removeListener(onChange);
  }, []);
  return data;
}

function Popup() {
  const today = useToday();
  const { years, holidays } = useHolidays();
  const [settings, save] = useSettings();
  // Months are counted from year 0, so moving past December needs no special case.
  const [chosenMonth, setChosenMonth] = useState<number>();
  // A date clicked in the year opens its month, without changing the saved view.
  const [picked, setPicked] = useState<string>();
  const [page, setPage] = useState<Page>(location.hash === RESTORE_HASH ? "leave" : "calendar");

  if (!settings) return null;
  const { category, weekStart, showLeave } = settings;
  const view = picked ? "month" : settings.view;
  const changeView = (next: "month" | "year") => {
    setPicked(undefined);
    save({ view: next });
  };
  if (category === undefined) {
    return (
      <main className="welcome">
        <h1>Which holidays do you get?</h1>
        {CATEGORIES.map((choice) => (
          <button key={choice} type="button" onClick={() => save({ category: choice })}>
            {CATEGORY_NAMES[choice].name}
            <small>{CATEGORY_NAMES[choice].who}</small>
          </button>
        ))}
        <p>Not sure? Ask your workplace. You can change this later in Settings.</p>
      </main>
    );
  }
  if (weekStart === undefined) {
    return (
      <main className="welcome">
        <h1>Which day should your week start on?</h1>
        {WEEKDAYS.map((name, day) => (
          <button key={name} type="button" onClick={() => save({ weekStart: day })}>
            {name}
          </button>
        ))}
        <p>You can change this later in Settings.</p>
      </main>
    );
  }

  const next = nextHoliday(holidays, today, category);
  const thisYear = Number(today.slice(0, 4));
  const shown = chosenMonth ?? thisYear * 12 + Number(today.slice(5, 7)) - 1;
  const year = Math.floor(shown / 12);
  const month = (shown % 12) + 1;
  const first = Math.min(thisYear, ...years) * 12;
  const last = Math.max(thisYear, ...years) * 12 + 11;
  const step = view === "month" ? 1 : 12;
  const legend = <Legend hasData={years.includes(year)} year={year} holidays={holidays} category={category} />;

  return (
    <main className={page === "calendar" ? view : page}>
      <header>
        {next ? (
          <p>
            <strong>{daysLeft(next.daysAway)}</strong>
            <span>
              {next.holidays.map(holidayLabel).join(", ")}, {formatDate(next.date)}
            </span>
          </p>
        ) : (
          <p>No coming holidays in the data yet.</p>
        )}
        <nav className="switch">
          {(Object.keys(PAGES) as Page[]).map((name) => (
            <button key={name} type="button" aria-pressed={page === name} onClick={() => setPage(name)}>
              {PAGES[name]}
            </button>
          ))}
        </nav>
      </header>
      {page === "settings" && <SettingsPage settings={settings} save={save} />}
      {page === "breaks" && (
        <LongWeekends holidays={holidays} category={category} today={today} showLeave={showLeave} onShowLeave={(show) => save({ showLeave: show })} />
      )}
      {page === "leave" && <LeavePage holidays={holidays} category={category} today={today} />}
      {page === "calendar" && (
        <>
          <div className="toolbar">
            <button type="button" className="arrow" aria-label={`Previous ${view}`} disabled={shown - step < first} onClick={() => setChosenMonth(shown - step)}>
              ‹
            </button>
            <h1>{view === "month" ? `${MONTHS[month - 1]} ${year}` : year}</h1>
            <button type="button" className="arrow" aria-label={`Next ${view}`} disabled={shown + step > last} onClick={() => setChosenMonth(shown + step)}>
              ›
            </button>
            {view === "year" && legend}
            <div className="switch">
              <button type="button" aria-pressed={view === "month"} onClick={() => changeView("month")}>
                Month
              </button>
              <button type="button" aria-pressed={view === "year"} onClick={() => changeView("year")}>
                Year
              </button>
            </div>
          </div>
          {view === "month" ? (
            <>
              <MonthView year={year} month={month} weekStart={weekStart} today={today} holidays={holidays} category={category} picked={picked} />
              {legend}
            </>
          ) : (
            <YearView
              year={year}
              weekStart={weekStart}
              today={today}
              holidays={holidays}
              category={category}
              onPick={(date) => {
                setPicked(date);
                setChosenMonth(Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1);
              }}
            />
          )}
        </>
      )}
    </main>
  );
}

function Legend({ hasData, year, holidays, category }: { hasData: boolean; year: number; holidays: readonly Holiday[]; category: Category }) {
  if (!hasData) return <p className="legend">No holiday data for {year} yet.</p>;
  const inYear = holidays.filter((h) => h.date.startsWith(`${year}-`));
  if (category === "mercantile" && !inYear.some((h) => h.categories.mercantile)) {
    return <p className="legend">No mercantile list for {year}. Only Poya days are filled.</p>;
  }
  return (
    <p className="legend">
      <span><i className="day poya" /> Poya day</span>
      <span><i className="day holiday" /> Other holiday</span>
      {inYear.some((h) => !isDayOff(h, category)) && <span><i className="day holiday other" /> Not yours</span>}
      <span><i className="day today" /> Today</span>
    </p>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
