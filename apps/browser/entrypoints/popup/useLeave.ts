import { EMPTY_BOOK, readLeave, type LeaveBook } from "@holiday-lk/core/leave";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";

const KEY = "leave";

/** Undefined when the saved records cannot be read. They are kept, never replaced by an empty book. */
async function load(): Promise<LeaveBook | undefined> {
  const saved = (await browser.storage.local.get(KEY))[KEY];
  return saved === undefined ? EMPTY_BOOK : readLeave(saved);
}

let queue: Promise<unknown> = Promise.resolve();

/** Changes run one at a time and start from what is saved, so quick edits do not overwrite each other. */
function write(change: () => Promise<LeaveBook>): Promise<void> {
  const result = queue.then(async () => browser.storage.local.set({ [KEY]: await change() }));
  queue = result.catch(() => {});
  return result;
}

export const replaceLeave = (book: LeaveBook) => write(async () => book);

export const changeLeave = (change: (book: LeaveBook) => LeaveBook) =>
  write(async () => {
    const book = await load();
    if (!book) throw new Error("The saved leave records cannot be read");
    return change(book);
  });

type LeaveState = { state: "loading" } | { state: "broken" } | { state: "ready"; book: LeaveBook };

/** Also follows changes made in another tab. */
export function useLeave(): LeaveState {
  const [leave, setLeave] = useState<LeaveState>({ state: "loading" });
  useEffect(() => {
    const refresh = () =>
      load().then(
        (book) => setLeave(book ? { state: "ready", book } : { state: "broken" }),
        (error) => {
          console.error("Could not load leave records", error);
          setLeave({ state: "broken" });
        },
      );
    const onChange = (changed: Record<string, unknown>) => {
      if (KEY in changed) void refresh();
    };
    browser.storage.local.onChanged.addListener(onChange);
    void refresh();
    return () => browser.storage.local.onChanged.removeListener(onChange);
  }, []);
  return leave;
}
