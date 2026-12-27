import { dateInColombo, holidayLabel, nextHoliday } from "@holiday-lk/core";
import { restore, update } from "@holiday-lk/core/online";
import * as builtIn from "@holiday-lk/data";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import "./style.css";

const REFRESH_MS = 60_000;
const SAVED_KEY = "holidays";

function Popup() {
  const [today, setToday] = useState(() => dateInColombo());
  useEffect(() => {
    const timer = setInterval(() => setToday(dateInColombo()), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const [holidays, setHolidays] = useState(builtIn.holidays);
  useEffect(() => {
    async function load() {
      const stored = await browser.storage.local.get(SAVED_KEY);
      const saved = restore(stored[SAVED_KEY], builtIn, browser.runtime.getManifest().version);
      setHolidays(saved.holidays);
      const updated = await update(saved);
      if (!updated) return;
      setHolidays(updated.holidays);
      await browser.storage.local.set({ [SAVED_KEY]: updated });
    }
    load().catch((error) => console.error("Could not load saved holidays", error));
  }, []);

  const next = nextHoliday(holidays, today, "public");
  return (
    <main>
      <h1>Next public holiday</h1>
      {next ? (
        <p>
          {next.holidays.map(holidayLabel).join(", ")}, {next.date}
        </p>
      ) : (
        <p>No holiday data yet.</p>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
