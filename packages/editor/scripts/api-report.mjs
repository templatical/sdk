#!/usr/bin/env node
// Public API reports for every published package.
//
// Each typed entry in a package's `exports` (a `types` condition) gets an
// api-extractor report at `packages/<pkg>/etc/<name>.api.md`. The entries are
// read from package.json, never listed here: a new subpath export gets a report
// without editing this script.
//
//   node packages/editor/scripts/api-report.mjs            check (CI): fail on any difference
//   node packages/editor/scripts/api-report.mjs --update   rewrite the reports
//
// Needs every package built first (`pnpm run build`): reports are made from the
// emitted `dist/**/*.d.ts`, which is what consumers compile against.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Extractor, ExtractorConfig } from "@microsoft/api-extractor";
import { run as runSurfaceSnapshots } from "./surface-snapshots.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const packagesDir = join(repoRoot, "packages");

/** `"."` → `"types"`, `"./adapters/openai"` → `"ai-kit.adapters-openai"`. */
export function reportName(packageName, subpath) {
  const base = packageName.replace(/^@templatical\//, "");
  if (subpath === ".") return base;
  return `${base}.${subpath.replace(/^\.\//, "").replaceAll("/", "-")}`;
}

/** Every `{ packageDir, packageName, subpath, typesPath, reportName }` to report on. */
export function collectEntries(root = packagesDir) {
  const entries = [];
  for (const dir of readdirSync(root).sort()) {
    const manifestPath = join(root, dir, "package.json");
    if (!existsSync(manifestPath)) continue;
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    if (manifest.private) continue;
    for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
      if (typeof target !== "object" || target === null) continue;
      if (typeof target.types !== "string") continue;
      entries.push({
        packageDir: join(root, dir),
        packageName: manifest.name,
        subpath,
        typesPath: target.types,
        reportName: reportName(manifest.name, subpath),
      });
    }
  }
  return entries;
}

function extractorConfigFor(entry) {
  const configObject = {
    projectFolder: entry.packageDir,
    // Git stores the reports with LF; the default CRLF would differ from a fresh checkout.
    newlineKind: "lf",
    mainEntryPointFilePath: join(entry.packageDir, entry.typesPath),
    bundledPackages: [],
    compiler: {
      overrideTsconfig: {
        compilerOptions: {
          target: "ES2022",
          module: "ESNext",
          moduleResolution: "bundler",
          lib: ["ES2022", "DOM", "DOM.Iterable"],
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          jsx: "preserve",
        },
        include: [join(entry.packageDir, "dist/**/*.d.ts")],
      },
    },
    apiReport: {
      enabled: true,
      // A public signature can reference a declaration the entry doesn't export
      // (an `extends` base, a parameter type). Without this the report names it
      // and leaves its members out, so a change to them would pass the check.
      includeForgottenExports: true,
      reportFileName: `${entry.reportName}.api.md`,
      reportFolder: join(entry.packageDir, "etc"),
      reportTempFolder: join(entry.packageDir, "node_modules/.api-report"),
    },
    dtsRollup: { enabled: false },
    docModel: { enabled: false },
    tsdocMetadata: { enabled: false },
    messages: {
      compilerMessageReporting: { default: { logLevel: "warning" } },
      extractorMessageReporting: {
        default: { logLevel: "warning" },
        "ae-missing-release-tag": { logLevel: "none" },
        "ae-forgotten-export": { logLevel: "none" },
        "ae-unresolved-link": { logLevel: "none" },
        // Doc coverage is not what this guard checks; the report shows the surface.
        "ae-undocumented": { logLevel: "none", addToApiReportFile: false },
      },
      tsdocMessageReporting: { default: { logLevel: "none" } },
    },
  };
  return ExtractorConfig.prepare({
    configObject,
    configObjectFullPath: join(entry.packageDir, "api-extractor.report.json"),
    packageJsonFullPath: join(entry.packageDir, "package.json"),
  });
}

const QUIET_MESSAGES = new Set([
  "console-api-report-not-copied",
  "console-api-report-created",
  "console-api-report-copied",
  "console-api-report-unchanged",
]);

function printDiff(entry) {
  const committed = join(entry.packageDir, "etc", `${entry.reportName}.api.md`);
  const generated = join(
    entry.packageDir,
    "node_modules/.api-report",
    `${entry.reportName}.api.md`,
  );
  if (!existsSync(committed)) {
    console.error(`${relative(repoRoot, committed)} does not exist yet.`);
    return;
  }
  const diff = spawnSync(
    "git",
    [
      "diff",
      "--no-index",
      "--no-color",
      relative(repoRoot, committed),
      relative(repoRoot, generated),
    ],
    { encoding: "utf8", cwd: repoRoot },
  );
  console.error(diff.stdout);
}

/**
 * Committed reports no entry produces any more (an export removed or renamed).
 * `packageNames` limits the search to those packages' `etc/` folders.
 */
export function obsoleteReports(root = packagesDir, packageNames) {
  const expected = new Set(
    collectEntries(root).map((e) =>
      join(e.packageDir, "etc", `${e.reportName}.api.md`),
    ),
  );
  const obsolete = [];
  for (const dir of readdirSync(root).sort()) {
    const manifestPath = join(root, dir, "package.json");
    if (!existsSync(manifestPath)) continue;
    if (packageNames) {
      const name = JSON.parse(readFileSync(manifestPath, "utf8")).name;
      if (!packageNames.has(name)) continue;
    }
    const etc = join(root, dir, "etc");
    if (!existsSync(etc)) continue;
    for (const file of readdirSync(etc).sort()) {
      if (!file.endsWith(".api.md")) continue;
      const path = join(etc, file);
      if (!expected.has(path)) obsolete.push(path);
    }
  }
  return obsolete;
}

/** The names in every package manifest under `root`. */
function packageNamesIn(root) {
  const names = new Set();
  for (const dir of readdirSync(root)) {
    const manifestPath = join(root, dir, "package.json");
    if (existsSync(manifestPath))
      names.add(JSON.parse(readFileSync(manifestPath, "utf8")).name);
  }
  return names;
}

export function run({ update = false, filter, root = packagesDir } = {}) {
  const entries = collectEntries(root).filter(
    (entry) =>
      !filter || entry.reportName === filter || entry.packageName === filter,
  );
  // A package filter counts even when the package has no typed entry left, so
  // its last report can still be removed.
  const isPackageFilter = !!filter && packageNamesIn(root).has(filter);
  if (entries.length === 0 && !isPackageFilter)
    throw new Error(`No package entry matches "${filter}".`);

  const stale = [];
  const failed = [];
  for (const path of obsoleteReports(
    root,
    // A report-name filter selects one report, so no obsolete report is in
    // scope; a package-name filter reconciles that package's folder.
    filter ? new Set(isPackageFilter ? [filter] : []) : undefined,
  )) {
    if (update) rmSync(path);
    else
      failed.push(
        `${relative(repoRoot, path)} belongs to no export any more (run \`pnpm run api:update\` to remove it)`,
      );
  }
  for (const entry of entries) {
    const dts = join(entry.packageDir, entry.typesPath);
    if (!existsSync(dts)) {
      failed.push(
        `${entry.reportName}: ${relative(repoRoot, dts)} is missing (run \`pnpm run build\` first)`,
      );
      continue;
    }
    if (update) mkdirSync(join(entry.packageDir, "etc"), { recursive: true });
    const result = Extractor.invoke(extractorConfigFor(entry), {
      localBuild: update,
      showVerboseMessages: false,
      messageCallback: (message) => {
        // A difference is reported below as a diff plus the command that fixes it.
        if (QUIET_MESSAGES.has(message.messageId)) message.handled = true;
      },
    });
    if (result.apiReportChanged && !update) {
      stale.push(entry.reportName);
      printDiff(entry);
    } else if (!result.succeeded)
      failed.push(
        `${entry.reportName}: api-extractor reported ${result.errorCount} error(s)`,
      );
  }

  for (const line of failed) console.error(line);
  if (stale.length > 0) {
    console.error(
      `The public API changed in: ${stale.join(", ")}.\n` +
        "If the change is intended, run `pnpm run api:update` and commit the reports under packages/*/etc/. " +
        "A removed or changed line is a breaking change and needs a major changeset.",
    );
  }
  const ok = failed.length === 0 && stale.length === 0;
  if (ok)
    console.log(
      `${update ? "Updated" : "Checked"} ${entries.length} API reports.`,
    );
  return ok;
}

/**
 * The command line's options. A `--filter` with no value is refused: read as
 * no filter, `--update` would rewrite and delete every report.
 */
export function parseArgs(args) {
  const filterIndex = args.indexOf("--filter");
  const filter = filterIndex >= 0 ? args[filterIndex + 1] : undefined;
  if (filterIndex >= 0 && (!filter || filter.startsWith("--")))
    throw new Error("--filter needs a package or report name.");
  return { update: args.includes("--update"), filter };
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(2);
  }
  const reportsOk = run(options);
  if (options.filter) {
    console.log("Skipped surface snapshots (--filter).");
    process.exit(reportsOk ? 0 : 1);
  }
  process.exit(
    reportsOk && (await runSurfaceSnapshots({ update: options.update }))
      ? 0
      : 1,
  );
}
