import { dateInColombo, holidayLabel, nextHoliday } from "@holiday-lk/core";
import { restore, update, type HolidaySet } from "@holiday-lk/core/online";
import * as builtIn from "@holiday-lk/data";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { MONTHS, MonthView, WEEKDAYS, YearView } from "./Calendar";
import { daysLeft, formatDate } from "./format";
import { LongWeekends } from "./LongWeekends";
import "./style.css";

const REFRESH_MS = 60_000;
const SAVED_KEY = "holidays";

function useToday(): string {
  const [today, setToday] = useState(() => dateInColombo());
  useEffect(() => {
    const timer = setInterval(() => setToday(dateInColombo()), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  return today;
}

function useHolidays(): HolidaySet {
  const [data, setData] = useState<HolidaySet>(builtIn);
  useEffect(() => {
    async function load() {
      const stored = await browser.storage.local.get(SAVED_KEY);
      const saved = restore(stored[SAVED_KEY], builtIn, browser.runtime.getManifest().version);
      setData(saved);
      const updated = await update(saved);
      if (!updated) return;
      setData(updated);
      await browser.storage.local.set({ [SAVED_KEY]: updated });
    }
    load().catch((error) => console.error("Could not load saved holidays", error));
  }, []);
  return data;
}

interface Settings {
  /** Missing until the user has chosen. */
  weekStart?: number;
  view: "month" | "year";
  showLeave: boolean;
}

/** undefined while loading. */
function useSettings() {
  const [settings, setSettings] = useState<Settings>();
  useEffect(() => {
    browser.storage.local.get(["weekStart", "view", "showLeave"]).then(
      ({ weekStart, view, showLeave }) =>
        setSettings({
          weekStart: typeof weekStart === "number" && WEEKDAYS[weekStart] ? weekStart : undefined,
          view: view === "month" ? "month" : "year",
          showLeave: showLeave === true,
        }),
      (error) => {
        console.error("Could not load settings", error);
        setSettings({ view: "year", showLeave: false });
      },
    );
  }, []);

  function save(change: Partial<Settings>) {
    setSettings((current) => current && { ...current, ...change });
    browser.storage.local.set(change).catch((error) => console.error("Could not save settings", error));
  }
  return [settings, save] as const;
}

function Popup() {
  const today = useToday();
  const { years, holidays } = useHolidays();
  const [settings, save] = useSettings();
  // Months are counted from year 0, so moving past December needs no special case.
  const [chosenMonth, setChosenMonth] = useState<number>();
  const [page, setPage] = useState<"calendar" | "breaks">("calendar");

  if (!settings) return null;
  const { weekStart, view, showLeave } = settings;
  if (weekStart === undefined) {
    return (
      <main className="welcome">
        <h1>Which day should your week start on?</h1>
        {WEEKDAYS.map((name, day) => (
          <button key={name} type="button" onClick={() => save({ weekStart: day })}>
            {name}
          </button>
        ))}
        <p>You can change this later.</p>
      </main>
    );
  }

  const next = nextHoliday(holidays, today, "public");
  const thisYear = Number(today.slice(0, 4));
  const shown = chosenMonth ?? thisYear * 12 + Number(today.slice(5, 7)) - 1;
  const year = Math.floor(shown / 12);
  const month = (shown % 12) + 1;
  const first = Math.min(thisYear, ...years) * 12;
  const last = Math.max(thisYear, ...years) * 12 + 11;
  const step = view === "month" ? 1 : 12;
  return (
    <main className={page === "calendar" ? view : page}>
      <header>
        <p className="next">
          {next ? (
            <>
              <strong>{daysLeft(next.daysAway)}:</strong> {next.holidays.map(holidayLabel).join(", ")}, {formatDate(next.date)}
            </>
          ) : (
            "No coming holidays in the data yet."
          )}
        </p>
        <button type="button" aria-pressed={page === "calendar"} onClick={() => setPage("calendar")}>
          Calendar
        </button>
        <button type="button" aria-pressed={page === "breaks"} onClick={() => setPage("breaks")}>
          Long weekends
        </button>
      </header>
      {page === "breaks" ? (
        <LongWeekends holidays={holidays} today={today} showLeave={showLeave} onShowLeave={(show) => save({ showLeave: show })} />
      ) : (
        <>
          <div className="toolbar">
            <button type="button" aria-label={`Previous ${view}`} disabled={shown - step < first} onClick={() => setChosenMonth(shown - step)}>
              ‹
            </button>
            <h1>{view === "month" ? `${MONTHS[month - 1]} ${year}` : year}</h1>
            <button type="button" aria-label={`Next ${view}`} disabled={shown + step > last} onClick={() => setChosenMonth(shown + step)}>
              ›
            </button>
            <button type="button" className="switch" aria-pressed={view === "month"} onClick={() => save({ view: "month" })}>
              Month
            </button>
            <button type="button" aria-pressed={view === "year"} onClick={() => save({ view: "year" })}>
              Year
            </button>
            <label>
              Week starts on{" "}
              <select value={weekStart} onChange={(event) => save({ weekStart: Number(event.target.value) })}>
                {WEEKDAYS.map((name, day) => (
                  <option key={name} value={day}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {view === "month" ? (
            <MonthView year={year} month={month} weekStart={weekStart} today={today} holidays={holidays} />
          ) : (
            <YearView year={year} weekStart={weekStart} today={today} holidays={holidays} />
          )}
          <footer>
            {years.includes(year) ? (
              <>
                <span><i className="day poya" /> Poya day</span>
                <span><i className="day holiday" /> Other public holiday</span>
                <span><i className="day today" /> Today</span>
              </>
            ) : (
              `No holiday data for ${year} yet.`
            )}
          </footer>
        </>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
