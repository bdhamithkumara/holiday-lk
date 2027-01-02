import { restore, type SavedHolidays } from "@holiday-lk/core/online";
import * as builtIn from "@holiday-lk/data";
import { browser } from "wxt/browser";

export const SAVED_KEY = "holidays";
/** The message the popup sends to ask the background script for an update. */
export const CHECK_NOW = "check-holidays";

export async function readHolidays(): Promise<SavedHolidays> {
  const stored = await browser.storage.local.get(SAVED_KEY);
  return restore(stored[SAVED_KEY], builtIn, browser.runtime.getManifest().version);
}
