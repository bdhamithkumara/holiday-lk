// Copies every store package into release/, and fails if one is missing.
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const path = (relative: string) => fileURLToPath(new URL(`../${relative}`, import.meta.url));
const version = (app: string): string => JSON.parse(readFileSync(path(`apps/${app}/package.json`), "utf8")).version;

const browser = version("browser");
const vscode = version("vscode");
const packages = [
  [`apps/browser/.output/holiday-lk-${browser}-chrome.zip`, `holiday-lk-${browser}-chrome-edge-opera.zip`],
  [`apps/browser/.output/holiday-lk-${browser}-firefox.zip`, `holiday-lk-${browser}-firefox.zip`],
  [`apps/browser/.output/holiday-lk-${browser}-sources.zip`, `holiday-lk-${browser}-firefox-sources.zip`],
  [`apps/vscode/holiday-lk-${vscode}.vsix`, `holiday-lk-${vscode}.vsix`],
] as const;

rmSync(path("release"), { recursive: true, force: true });
mkdirSync(path("release"));
for (const [from, to] of packages) {
  copyFileSync(path(from), path(`release/${to}`));
  console.log(`release/${to} (${Math.ceil(statSync(path(from)).size / 1024)} KB)`);
}
