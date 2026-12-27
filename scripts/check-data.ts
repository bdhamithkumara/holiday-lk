// Warns when the holiday data is not ready for a store. With --release, fails instead.
import { uncheckedYears, years } from "@holiday-lk/data";
import { dateInColombo } from "../packages/core/src/index.ts";

const release = process.argv.includes("--release");
const thisYear = Number(dateInColombo().slice(0, 4));

// Past years no longer matter to users, so they do not block a release.
const problems = uncheckedYears.filter((year) => year >= thisYear).map((year) => `a second person has not checked ${year}`);
if (!years.includes(thisYear)) problems.push(`no holiday data for ${thisYear}`);

for (const problem of problems) console.error(`${release ? "error" : "warning"}: ${problem}`);
if (problems.length > 0) {
  console.error("Do not upload these packages to a store.");
  if (release) process.exitCode = 1;
}
