import { dateInColombo, holidayLabel, nextHoliday } from "@holiday-lk/core";
import { holidays } from "@holiday-lk/data";
import * as vscode from "vscode";

const REFRESH_MS = 60_000;

export function activate(context: vscode.ExtensionContext): void {
  const item = vscode.window.createStatusBarItem("holiday-lk.next", vscode.StatusBarAlignment.Right);
  item.name = "HolidayLK";

  const refresh = () => {
    const next = nextHoliday(holidays, dateInColombo(), "public");
    if (next) {
      item.text = `$(calendar) ${next.holidays.map(holidayLabel).join(", ")}`;
      item.tooltip = `Next public holiday: ${next.date}`;
    } else {
      item.text = "$(calendar) HolidayLK";
      item.tooltip = "No holiday data yet.";
    }
  };

  refresh();
  item.show();
  const timer = setInterval(refresh, REFRESH_MS);
  context.subscriptions.push(item, { dispose: () => clearInterval(timer) });
}
