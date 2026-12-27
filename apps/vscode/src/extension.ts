import { dateInColombo, holidayLabel, nextHoliday } from "@holiday-lk/core";
import { restore, update } from "@holiday-lk/core/online";
import * as builtIn from "@holiday-lk/data";
import * as vscode from "vscode";

const REFRESH_MS = 60_000;
const ONLINE_MS = 60 * 60_000;
const SAVED_KEY = "holidays";

export function activate(context: vscode.ExtensionContext): void {
  const item = vscode.window.createStatusBarItem("holiday-lk.next", vscode.StatusBarAlignment.Right);
  item.name = "HolidayLK";

  let saved = restore(context.globalState.get(SAVED_KEY), builtIn, String(context.extension.packageJSON.version));

  const refresh = () => {
    const next = nextHoliday(saved.holidays, dateInColombo(), "public");
    if (next) {
      item.text = `$(calendar) ${next.holidays.map(holidayLabel).join(", ")}`;
      item.tooltip = `Next public holiday: ${next.date}`;
    } else {
      item.text = "$(calendar) HolidayLK";
      item.tooltip = "No holiday data yet.";
    }
  };

  const checkOnline = async () => {
    const updated = await update(saved);
    if (!updated) return;
    saved = updated;
    refresh();
    await context.globalState.update(SAVED_KEY, updated);
  };
  const tryOnline = () => void checkOnline().catch((error) => console.error("HolidayLK: could not save holidays", error));

  refresh();
  item.show();
  tryOnline();
  const onlineTimer = setInterval(tryOnline, ONLINE_MS);
  const timer = setInterval(refresh, REFRESH_MS);
  context.subscriptions.push(item, { dispose: () => clearInterval(timer) }, { dispose: () => clearInterval(onlineTimer) });
}
