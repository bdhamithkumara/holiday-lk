import { useEffect, useLayoutEffect, useState } from "react";
import { browser } from "wxt/browser";

export const MODES = ["auto", "light", "dark"] as const;
export const COLOURS = ["blue", "green", "pink", "purple"] as const;

export interface Settings {
  /** 0 for Sunday. Missing until the user has chosen. */
  weekStart?: number;
  view: "month" | "year";
  showLeave: boolean;
  /** Notify about holidays announced at short notice, and moved ones. On unless turned off. */
  alerts: boolean;
  /** "auto" follows the device. */
  mode: (typeof MODES)[number];
  colour: (typeof COLOURS)[number];
}

const KEYS = ["weekStart", "view", "showLeave", "alerts", "mode", "colour"];

/** Reads saved values and replaces anything unusable with the default. */
function read(saved: Record<string, unknown>): Settings {
  const { weekStart, view, showLeave, alerts, mode, colour } = saved;
  return {
    weekStart: typeof weekStart === "number" && Number.isInteger(weekStart) && weekStart >= 0 && weekStart <= 6 ? weekStart : undefined,
    view: view === "month" ? "month" : "year",
    showLeave: showLeave === true,
    alerts: alerts !== false,
    mode: MODES.find((m) => m === mode) ?? "auto",
    colour: COLOURS.find((c) => c === colour) ?? "blue",
  };
}

/** The settings are undefined while loading. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>();
  useEffect(() => {
    browser.storage.local.get(KEYS).then(
      (saved) => setSettings(read(saved)),
      (error) => {
        console.error("Could not load settings", error);
        setSettings(read({}));
      },
    );
  }, []);

  const mode = settings?.mode;
  const colour = settings?.colour;
  useLayoutEffect(() => {
    if (!mode || !colour) return;
    document.documentElement.dataset.mode = mode;
    document.documentElement.dataset.colour = colour;
  }, [mode, colour]);

  function save(change: Partial<Settings>) {
    setSettings((current) => current && { ...current, ...change });
    browser.storage.local.set(change).catch((error) => console.error("Could not save settings", error));
  }
  return [settings, save] as const;
}
