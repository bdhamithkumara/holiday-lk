import { dateInColombo, nextHoliday } from "@holiday-lk/core";
import { holidays } from "@holiday-lk/data";
import { createRoot } from "react-dom/client";
import "./style.css";

function Popup() {
  const next = nextHoliday(holidays, dateInColombo(), "public");
  return (
    <main>
      <h1>Next public holiday</h1>
      {next ? (
        <p>
          {next.holidays.map((h) => h.names.en).join(", ")}, {next.date}
        </p>
      ) : (
        <p>No holiday data yet.</p>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
