import { addDays, dateInColombo } from "@holiday-lk/core";
import { changes, isDue, update, type HolidayChange } from "@holiday-lk/core/online";
import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { CHECK_NOW, readCategory, readHolidays, SAVED_KEY } from "../holidays";
import { formatDate } from "./popup/format";

const ALARM = "check-holidays";
const ALERTED_KEY = "alerted";
const MAX_ALERTED = 100;
const CHECK_MINUTES = 6 * 60;
const RETRY_MINUTES = 30;

export default defineBackground(() => {
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM) void checkInBackground();
  });
  browser.runtime.onMessage.addListener((message) => {
    if (message === CHECK_NOW) void check();
  });
  browser.notifications.onClicked.addListener((id) => {
    void browser.notifications.clear(id);
    void browser.tabs.create({ url: browser.runtime.getURL("/popup.html") });
  });
  // People often hear about a holiday late in the evening, so also look when the browser starts.
  browser.runtime.onStartup.addListener(() => void checkInBackground());
  void startTimer();
});

async function startTimer() {
  if (await browser.alarms.get(ALARM)) return;
  await setTimer(1);
}

const setTimer = (delayInMinutes: number) => browser.alarms.create(ALARM, { delayInMinutes, periodInMinutes: CHECK_MINUTES });

const alertsOn = async () => (await browser.storage.local.get("alerts")).alerts === true;

/** Without alerts there is nothing to do until the popup opens. */
async function checkInBackground() {
  if (await alertsOn()) await check();
}

let running: Promise<void> | undefined;

/** The timer and the popup can ask at the same time, but only one check runs. */
function check(): Promise<void> {
  running ??= updateAndAlert()
    .catch((error) => console.error("Could not check for new holidays", error))
    .finally(() => {
      running = undefined;
    });
  return running;
}

async function updateAndAlert() {
  const before = await readHolidays();
  if (!isDue(before)) return;
  const after = await update(before);
  if (!after) return setTimer(RETRY_MINUTES); // Often there is no connection just after the computer starts.

  const stored = await browser.storage.local.get([ALERTED_KEY, "category"]);
  const alerted: string[] = Array.isArray(stored[ALERTED_KEY]) ? stored[ALERTED_KEY] : [];
  const today = dateInColombo();
  const category = readCategory(stored.category) ?? "public";
  // A new app version starts again from its built-in dates, so remember what was already shown.
  const fresh = changes(before, after, today, category).filter((change) => !alerted.includes(keyOf(change)));
  if (fresh.length > 0 && (await alertsOn())) {
    for (const change of fresh) await notify(change, today);
  }
  await browser.storage.local.set({
    [SAVED_KEY]: after,
    [ALERTED_KEY]: [...alerted, ...fresh.map(keyOf)].slice(-MAX_ALERTED),
  });
  await setTimer(CHECK_MINUTES);
}

const keyOf = ({ kind, holiday }: HolidayChange) => `${kind}:${holiday.id}:${holiday.date}`;

async function notify(change: HolidayChange, today: string) {
  try {
    await browser.notifications.create(keyOf(change), {
      type: "basic",
      iconUrl: browser.runtime.getURL("/icon/128.png"),
      ...describe(change, today),
    });
  } catch (error) {
    console.error("Could not show an alert", error); // The dates must still be saved.
  }
}

function describe({ kind, holiday, previousDate }: HolidayChange, today: string): { title: string; message: string } {
  const { names, special, date } = holiday;
  const details = special ? `\nReason: ${special.reason}\nFor: ${special.appliesTo}` : "";
  if (kind === "moved" && previousDate) {
    return { title: "Holiday moved", message: `${names.en}\nFrom ${formatDate(previousDate)} to ${formatDate(date)}${details}` };
  }
  const day = date === today ? " for today" : date === addDays(today, 1) ? " for tomorrow" : "";
  return { title: `Holiday announced${day}`, message: `${formatDate(date)}: ${names.en}${details}` };
}
