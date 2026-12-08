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
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Extractor, ExtractorConfig } from "@microsoft/api-extractor";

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

export function run({ update = false, filter, root = packagesDir } = {}) {
  const entries = collectEntries(root).filter(
    (entry) =>
      !filter || entry.reportName === filter || entry.packageName === filter,
  );
  if (entries.length === 0)
    throw new Error(`No package entry matches "${filter}".`);

  const stale = [];
  const failed = [];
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

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  const args = process.argv.slice(2);
  const filterIndex = args.indexOf("--filter");
  const ok = run({
    update: args.includes("--update"),
    filter: filterIndex >= 0 ? args[filterIndex + 1] : undefined,
  });
  process.exit(ok ? 0 : 1);
}
