#!/usr/bin/env node
/**
 * Materialize a tiny vanilla consumer (just an HTML page that calls `init()`)
 * into a temp directory, then build + pack the editor and install the tarball
 * into that consumer and run the consumer's production build. Playwright's
 * webServer command then runs `vite preview` on that build. Combined with the smoke spec this catches the
 * duplicate-Vue-reactivity-instance class of regression — the editor renders
 * chrome but every interaction silently no-ops — exactly as a real consumer
 * would experience it.
 *
 * No checked-in consumer project. Fixtures live under
 * `packages/editor/tests/e2e-fixtures/vanilla-consumer/` and are copied into
 * a per-checkout folder under the OS temp directory (`vanillaConsumerDir`),
 * outside the repo so the consumer cannot resolve workspace packages.
 *
 * Idempotent — wipes that folder before re-materializing.
 */

import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  materializeConsumer,
  repoRootFrom,
  vanillaConsumerDir,
} from "./consumer-fixture.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const EDITOR_DIR = resolve(__dirname, "..");
const REPO_ROOT = repoRootFrom(__dirname);
const FIXTURE_DIR = join(EDITOR_DIR, "tests/e2e-fixtures/vanilla-consumer");
const CONSUMER_DIR = vanillaConsumerDir(REPO_ROOT);

const log = (msg) => process.stdout.write(`[e2e-prep] ${msg}\n`);

const packDir = mkdtempSync(join(tmpdir(), "tpl-e2e-pack-"));
try {
  // The renderer is an optional peer of the editor; the fixture installs both
  // because we exercise `editor.toMjml()`. Everything the two pull in
  // transitively is packed and pinned too — see consumer-fixture.mjs.
  materializeConsumer({
    repoRoot: REPO_ROOT,
    fixtureDir: FIXTURE_DIR,
    consumerDir: CONSUMER_DIR,
    packDir,
    omitOptional: true,
    log,
  });

  // Sanity-check: published artifacts that we claim consumers can import must
  // actually arrive in node_modules.
  const installedDist = join(
    CONSUMER_DIR,
    "node_modules/@templatical/editor/dist",
  );
  for (const expected of ["templatical-editor.js", "style.css"]) {
    if (!existsSync(join(installedDist, expected))) {
      throw new Error(
        `expected ${expected} in installed editor's dist/ — install or build is broken`,
      );
    }
  }

  for (const [name, expected] of [
    ["vite", "6.4.2"],
    ["esbuild", "0.25.12"],
  ]) {
    const manifest = JSON.parse(
      readFileSync(
        join(CONSUMER_DIR, "node_modules", name, "package.json"),
        "utf8",
      ),
    );
    if (manifest.version !== expected) {
      throw new Error(
        `expected consumer ${name}@${expected}, got ${manifest.version}`,
      );
    }
  }
  const viteRequire = createRequire(
    join(CONSUMER_DIR, "node_modules/vite/package.json"),
  );
  if (viteRequire("esbuild/package.json").version !== "0.25.12") {
    throw new Error("Vite 6 must resolve esbuild@0.25.12");
  }

  // A dev server never resolves an `import()` it doesn't reach, so a
  // consumer's production build is the only place an undeclared optional
  // import fails. A bare import also resolves from every
  // ancestor node_modules, so the build proves nothing once an optional peer is
  // in one of them. Check those
  // folders the way a bundler does, not with Node's resolver: it also reads
  // NODE_PATH, which pnpm's `.bin` shims point at its hoist folder, and Vite
  // never consults it.
  for (const name of ["@templatical/quality"]) {
    const leaked = ancestorNodeModules(CONSUMER_DIR).find((dir) =>
      existsSync(join(dir, name, "package.json")),
    );
    if (leaked) {
      throw new Error(
        `${name} is installed in ${leaked}, where the consumer resolves bare imports, so its production build can no longer catch an undeclared optional import`,
      );
    }
  }
  log("running the consumer's production build (vite build)");
  execSync("node node_modules/vite/bin/vite.js build --logLevel warn", {
    cwd: CONSUMER_DIR,
    stdio: "inherit",
  });

  log(`OK — consumer at ${CONSUMER_DIR}`);
} finally {
  rmSync(packDir, { recursive: true, force: true });
}

/** Every `node_modules` folder a bare import from `dir` is looked up in. */
function ancestorNodeModules(dir) {
  const folders = [];
  for (let current = dir; ; current = dirname(current)) {
    folders.push(
      basename(current) === "node_modules"
        ? current
        : join(current, "node_modules"),
    );
    if (dirname(current) === current) return folders;
  }
}
