# holiday-lk

The HolidayLK apps and the date logic they share. Holiday dates live in the [holiday-lk-data](https://github.com/bdhamithkumara/holiday-lk-data) repository.

| Folder | What it is |
|---|---|
| `packages/core` | `@holiday-lk/core`: date logic, no browser or VS Code code |
| `apps/browser` | Extension for Chrome, Edge, Opera and Firefox |
| `apps/vscode` | Extension for VS Code |

## Browser extension

- A calendar of one month or the whole year. It remembers which one you chose. Poya days have a yellow circle and other holidays have a yellow rectangle. Clicking a date in the year opens its month. One month also labels each holiday as Poya, Public, Bank or Mercantile.
- The first time it opens, it asks which holidays the user gets (public, bank, or mercantile and Poya) and which day the week starts on. Days left, long weekends and alerts follow that choice. Holidays outside it are shown as an outline.
- Themes: four colours, in light, dark or the same as the device.
- Days left until the next holiday.
- My leave: annual, casual and sick leave used and left each year. It is saved only in the browser, with a backup file. There is no field for a reason.
- Alerts when the government announces an extra public holiday, for example for bad weather, or moves one. They are off at first and can be turned on in Settings.
- Long weekends. A checkbox, off at first, also shows which leave days make a longer break. It counts Saturday and Sunday as days off and leaves out special holidays, because they may not cover everyone.

## Setup

Clone both repositories side by side:

```text
some-folder/
  holiday-lk/
  holiday-lk-data/
```

```sh
git clone https://github.com/bdhamithkumara/holiday-lk-data.git
git clone https://github.com/bdhamithkumara/holiday-lk.git
cd holiday-lk-data && pnpm install && pnpm build
cd ../holiday-lk && pnpm install
```

## Commands

```sh
pnpm test
pnpm typecheck
pnpm package           # build every store package into release/
pnpm package:release   # check the data, run all tests, then build
```

## Online updates

The apps download `holidays.json` from the data repository's GitHub Pages site, at most every six hours. The browser extension does this when it is opened. With alerts on, it also does this in the background and when the browser starts. The address is in `packages/core/src/online.ts`.

- Only years that a second person has checked are used.
- If the file is broken or there is no internet, the apps keep the saved or built-in holidays.

## Store packages

Use `pnpm package:release` for anything you upload to a store. It stops if this year has no holidays or a second person has not checked the current and later years.

Put shared logic in `packages/core`. Apps only display it, so one change reaches every format.

| File in `release/` | Upload to |
|---|---|
| `holiday-lk-<version>-chrome-edge-opera.zip` | Chrome Web Store, Edge Add-ons, Opera Add-ons |
| `holiday-lk-<version>-firefox.zip` | Firefox Add-ons (Mozilla signs it and returns an `.xpi`) |
| `holiday-lk-<version>-firefox-sources.zip` | Firefox Add-ons, when asked for source code |
| `holiday-lk-<version>.vsix` | VS Code Marketplace, Open VSX |

Mozilla must be able to rebuild the add-on from the source file, so publish `@holiday-lk/data` to npm and remove the `overrides` entry in `pnpm-workspace.yaml` before submitting to Firefox.
