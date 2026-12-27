import { dateInColombo, holidayLabel, nextHoliday } from "@holiday-lk/core";
import { holidays } from "@holiday-lk/data";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const REFRESH_MS = 60_000;

function Popup() {
  const [today, setToday] = useState(() => dateInColombo());
  useEffect(() => {
    const timer = setInterval(() => setToday(dateInColombo()), REFRESH_MS);
    return () => clearInterval(timer);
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
