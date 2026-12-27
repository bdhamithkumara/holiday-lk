// Warns when the apps would ship without holidays for this year. With --release, fails instead.
import { readFileSync } from "node:fs";
import { dateInColombo } from "../packages/core/src/index.ts";

const file = new URL("../apps/browser/node_modules/@holiday-lk/data/dist/v1/holidays.json", import.meta.url);
const { holidays } = JSON.parse(readFileSync(file, "utf8")) as { holidays: { date: string }[] };
const year = dateInColombo().slice(0, 4);

if (!holidays.some((h) => h.date.startsWith(`${year}-`))) {
  const release = process.argv.includes("--release");
  console.error(`${release ? "error" : "warning"}: no holiday data for ${year}. Do not upload these packages to a store.`);
  if (release) process.exitCode = 1;
}
