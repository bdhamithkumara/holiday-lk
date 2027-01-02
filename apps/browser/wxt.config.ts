import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: "HolidayLK",
    description: "Sri Lankan calendar with Poya, public, bank and mercantile holidays, long weekends and a private leave tracker.",
    homepage_url: "https://github.com/bdhamithkumara/holiday-lk",
    permissions: ["storage", "alarms", "notifications"],
    // The popup styles need light-dark().
    ...(browser !== "firefox" && { minimum_chrome_version: "123" }),
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          // Permanent once published: changing it creates a different add-on.
          id: "holiday-lk@holiday-lk",
          strict_min_version: "140.0",
          data_collection_permissions: { required: ["none"] },
        },
      },
    }),
  }),
  zip: {
    name: "holiday-lk",
    // Mozilla rebuilds the add-on from source, so include the whole workspace.
    sourcesRoot: "../..",
    excludeSources: ["release/**", "**/dist/**", "**/*.vsix"],
  },
});
