// Prints the Playwright container tag CI runs in (`v<version>-jammy`), read
// from the `@playwright/test` resolution in pnpm-lock.yaml. The lockfile is the
// only copy of the version: a tag written into a workflow by hand goes stale on
// every Renovate bump, and the e2e jobs then run in an image whose browser
// builds don't match the installed @playwright/test.
//
// Usage: node .github/scripts/playwright-image-tag.mjs [path/to/pnpm-lock.yaml]
// With GITHUB_OUTPUT set, it also writes `tag=<tag>` there.
import { appendFileSync, readFileSync } from "node:fs";

const lockPath = process.argv[2] ?? "pnpm-lock.yaml";
const version = readFileSync(lockPath, "utf8").match(
  /'@playwright\/test':\n\s+specifier: [^\n]+\n\s+version: (\d+\.\d+\.\d+)/,
)?.[1];

if (!version) {
  console.error(`No @playwright/test resolution found in ${lockPath}.`);
  process.exit(1);
}

const tag = `v${version}-jammy`;
console.log(tag);
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `tag=${tag}\n`);
}
