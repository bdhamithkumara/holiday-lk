import type { Category } from "@holiday-lk/core";
import { restore, type SavedHolidays } from "@holiday-lk/core/online";
import * as builtIn from "@holiday-lk/data";
import { browser } from "wxt/browser";

export const SAVED_KEY = "holidays";
/** The message the popup sends to ask the background script for an update. */
export const CHECK_NOW = "check-holidays";

export const CATEGORIES = ["public", "bank", "mercantile"] as const satisfies readonly Category[];

/** The saved choice, or undefined when the user has not chosen. */
export const readCategory = (saved: unknown): Category | undefined => CATEGORIES.find((c) => c === saved);

export async function readHolidays(): Promise<SavedHolidays> {
  const stored = await browser.storage.local.get(SAVED_KEY);
  return restore(stored[SAVED_KEY], builtIn, browser.runtime.getManifest().version);
}
