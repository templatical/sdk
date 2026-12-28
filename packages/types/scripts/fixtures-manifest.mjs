// Writes MANIFEST.sha256 in each fixture folder (tests/fixtures/operations,
// tests/fixtures/migrations): one `<sha256>  <file>` line per fixture, sorted
// by file name. Run it after any fixture edit so each manifest continues to
// check the exact fixture set:
//
//   pnpm --filter @templatical/types run fixtures:manifest
//
// `--check` exits 1 instead of writing when a committed manifest is stale.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "../tests/fixtures");
const folders = ["operations", "migrations"].map((name) => join(root, name));

export function buildManifest(folder = folders[0]) {
  return (
    readdirSync(folder)
      .filter((file) => file.endsWith(".json"))
      .sort()
      .map((file) => {
        const hash = createHash("sha256")
          .update(readFileSync(join(folder, file)))
          .digest("hex");
        return `${hash}  ${file}`;
      })
      .join("\n") + "\n"
  );
}

if (process.argv[1] === import.meta.filename) {
  let stale = false;
  for (const folder of folders) {
    const manifestPath = join(folder, "MANIFEST.sha256");
    const manifest = buildManifest(folder);
    if (process.argv.includes("--check")) {
      if (readFileSync(manifestPath, "utf8") !== manifest) stale = true;
    } else {
      writeFileSync(manifestPath, manifest);
      console.log(
        `${manifestPath}: ${manifest.trim().split("\n").length} fixtures`,
      );
    }
  }
  if (stale) {
    console.error(
      "A MANIFEST.sha256 is stale. Run: pnpm --filter @templatical/types run fixtures:manifest",
    );
    process.exit(1);
  }
}
