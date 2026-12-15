/**
 * Materialize an `e2e-fixtures/*` consumer project or an `examples/*` app:
 * pack every workspace `@templatical/*` package it pulls in (a fixture builds
 * them first; an example builds them only when asked), install the tarballs,
 * and pin the transitive ones so nothing is resolved from the registry.
 *
 * Every published package except the editor leaves `@templatical/types`
 * external — `core`, `quality`, `media-library`, `renderer`, `template-tools`
 * and the `import-*` converters all declare it as a runtime dependency, and only the
 * editor bundles it. So any fixture that installs one of them resolves types
 * itself, and `pnpm pack` rewrites the `workspace:*` spec to the current
 * version, which npm then fetches from the registry. A symbol added to types in
 * the same PR is missing from that published copy, and the harness fails with
 * `export 'x' was not found` on the PR that introduces it and nowhere else.
 * Hence the synthesized `overrides`: the closure is derived from the workspace
 * graph rather than named, so pointing a fixture at another package costs
 * nothing and cannot reintroduce that failure.
 *
 * The packages ship as one changesets `fixed` group, so a real install never
 * pairs a new dependent with an older dependency — only this harness can
 * manufacture that pairing. If they ever stop being one group, these overrides
 * start hiding a genuine range-resolution failure and the fix moves to the
 * package boundary instead (issue #549).
 */

import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  parse,
  resolve,
  sep,
} from "node:path";

const SCOPE = "@templatical/";

/**
 * The nearest `pnpm-workspace.yaml` at or above `from`. Found from the working
 * directory, not `import.meta`: Playwright loads this module through its
 * CommonJS transform (`playwright.consumer.config.ts`), where `import.meta` is
 * a syntax error.
 */
function workspaceYamlPath(from = process.cwd()) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    const candidate = join(dir, "pnpm-workspace.yaml");
    if (existsSync(candidate)) return candidate;
    if (dirname(dir) === dir) {
      throw new Error(`No pnpm-workspace.yaml at or above ${from}`);
    }
  }
}

/**
 * The `--before` date for every npm install here: now minus the workspace's
 * `minimumReleaseAge`. These installs have no lockfile and resolve every range
 * fresh, so without it they take versions pnpm and Renovate would still hold
 * back, including one published seconds earlier whose tarball the registry
 * CDN doesn't serve yet (a 404 mid-install).
 */
export function npmReleaseCutoff(
  workspaceYaml = readFileSync(workspaceYamlPath(), "utf8"),
  now = Date.now(),
) {
  const minutes = Number(
    /^minimumReleaseAge:\s*(\d+)\s*$/m.exec(workspaceYaml)?.[1],
  );
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new Error("pnpm-workspace.yaml sets no positive minimumReleaseAge");
  }
  return new Date(now - minutes * 60_000).toISOString();
}

/** `npm install` with the release-age cutoff; every install goes through it. */
export function npmInstallCommand(flags = []) {
  return [
    "npm install",
    ...flags,
    "--no-fund",
    "--no-audit",
    `--before=${npmReleaseCutoff()}`,
  ].join(" ");
}

/**
 * `@templatical/import-beefree` -> `IMPORT_BEEFREE_TARBALL_PLACEHOLDER`.
 *
 * Fixtures write the token instead of a version so the manifest stays readable
 * as a consumer manifest; deriving it from the name in both directions is what
 * keeps a fixture from inventing a spelling the script never substitutes.
 */
export function tarballPlaceholder(pkgName) {
  return `${pkgName.slice(SCOPE.length).replace(/-/g, "_").toUpperCase()}_TARBALL_PLACEHOLDER`;
}

/** Read every workspace package under `packages/` into a name -> manifest map. */
export function readWorkspacePackages(repoRoot) {
  const packagesDir = join(repoRoot, "packages");
  const manifests = new Map();
  for (const entry of readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = join(packagesDir, entry.name, "package.json");
    if (!existsSync(manifestPath)) continue;
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifests.set(manifest.name, {
      ...manifest,
      dir: join(packagesDir, entry.name),
    });
  }
  return manifests;
}

function scopedKeys(manifest, field) {
  return Object.keys(manifest?.[field] ?? {}).filter((name) =>
    name.startsWith(SCOPE),
  );
}

/**
 * The `@templatical/*` packages a fixture declares directly, in declaration
 * order. Throws when a dependency's spec isn't the placeholder this script
 * substitutes — a typo would otherwise install whatever the registry has.
 */
export function readFixtureRoots(fixtureManifest) {
  const roots = [];
  for (const field of ["dependencies", "devDependencies"]) {
    for (const name of scopedKeys(fixtureManifest, field)) {
      const spec = fixtureManifest[field][name];
      const expected = tarballPlaceholder(name);
      if (spec !== expected) {
        throw new Error(
          `fixture declares ${name}: "${spec}" — expected the placeholder "${expected}"`,
        );
      }
      roots.push(name);
    }
  }
  return roots;
}

/**
 * Walk dependencies and optionalDependencies from the direct packages to
 * everything npm would resolve transitively. Peers are not followed:
 * renderer is an optional peer, so a fixture that wants it
 * declares it directly. Quality also has an optional dependency declaration,
 * so it and its dependencies must be packed even for omitted installs.
 */
export function resolveWorkspaceClosure(roots, manifests) {
  const closure = new Set();
  const queue = [...roots];
  while (queue.length > 0) {
    const name = queue.shift();
    if (closure.has(name)) continue;
    const manifest = manifests.get(name);
    if (!manifest) {
      throw new Error(`${name} is not a workspace package under packages/`);
    }
    closure.add(name);
    queue.push(
      ...["dependencies", "optionalDependencies"].flatMap((field) =>
        scopedKeys(manifest, field),
      ),
    );
  }
  const rootSet = new Set(roots);
  return {
    closure: [...closure].sort(),
    transitive: [...closure].filter((name) => !rootSet.has(name)).sort(),
  };
}

/**
 * What to build for a closure, in order: the closure plus every workspace
 * package their builds read from a sibling's `dist/`, each after the packages
 * it reads.
 *
 * Dependencies, optionalDependencies and devDependencies extend the set. A build
 * reads them through the workspace symlinks: the editor's `vite build` bundles
 * core and types from their `dist/` (only media-library is aliased to `src/`),
 * and its `vue-tsc` step type-resolves its workspace dependencies from
 * theirs. The manifest cannot tell those from a devDependency only tests use
 * (import-html's renderer), so that one is built too.
 *
 * `peerDependencies` only order: a peer already in the set goes first, but
 * none is added, because no build reads a peer's `dist/` — the editor declares
 * the renderer in `src/renderer.d.ts`, and quality is also an optional
 * dependency. That edge set is acyclic across the whole workspace.
 */
export function buildOrder(closure, manifests) {
  const toBuild = new Set();
  const queue = [...closure];
  while (queue.length > 0) {
    const name = queue.shift();
    if (toBuild.has(name)) continue;
    toBuild.add(name);
    queue.push(
      ...["dependencies", "optionalDependencies", "devDependencies"].flatMap(
        (field) => scopedKeys(manifests.get(name), field),
      ),
    );
  }
  const deps = new Map(
    [...toBuild].map((name) => [
      name,
      new Set(
        [
          "dependencies",
          "optionalDependencies",
          "devDependencies",
          "peerDependencies",
        ]
          .flatMap((field) => scopedKeys(manifests.get(name), field))
          .filter((dep) => toBuild.has(dep)),
      ),
    ]),
  );

  const ordered = [];
  const remaining = [...toBuild].sort();
  while (remaining.length > 0) {
    const next = remaining.filter((name) =>
      [...deps.get(name)].every((dep) => ordered.includes(dep)),
    );
    if (next.length === 0) {
      throw new Error(
        `cycle in @templatical build order among: ${remaining.join(", ")}`,
      );
    }
    for (const name of next) {
      ordered.push(name);
      remaining.splice(remaining.indexOf(name), 1);
    }
  }
  return ordered;
}

/**
 * The `@templatical/*` packages an example declares directly. An example is a
 * real consumer project, so its specs are real ranges, and each must equal
 * `^<workspace version>`: sync-pins writes exactly that at release, and any
 * other range would install a different version than the one this PR builds.
 */
export function readExampleRoots(exampleManifest, manifests) {
  const roots = [];
  for (const field of ["dependencies", "devDependencies"]) {
    for (const name of scopedKeys(exampleManifest, field)) {
      const workspace = manifests.get(name);
      if (!workspace) {
        throw new Error(`${name} is not a workspace package under packages/`);
      }
      const spec = exampleManifest[field][name];
      const expected = `^${workspace.version}`;
      if (spec !== expected) {
        throw new Error(
          `example declares ${name}: "${spec}" — expected "${expected}" (run: pnpm --filter @templatical/template-tools run sync-pins)`,
        );
      }
      roots.push(name);
    }
  }
  return roots;
}

/**
 * A copy of `manifest` with each direct `@templatical/*` dependency pointed at
 * its tarball, plus `overrides` pinning every transitive one (see the header).
 * Pure: the input is not mutated.
 */
export function withTarballs(manifest, tarballs, transitive) {
  const out = structuredClone(manifest);
  for (const field of ["dependencies", "devDependencies"]) {
    for (const name of scopedKeys(out, field)) {
      out[field][name] = tarballs.get(name);
    }
  }
  if (transitive.length === 0) return out;
  return {
    ...out,
    "//overrides": OVERRIDES_NOTE,
    overrides: Object.fromEntries(
      transitive.map((name) => [name, tarballs.get(name)]),
    ),
  };
}

/** Build output, installs, local data and lockfiles never leave the example. */
const EXAMPLE_SKIPPED = new Set([
  "node_modules",
  ".next",
  ".nuxt",
  ".output",
  ".svelte-kit",
  ".react-router",
  "build",
  "dist",
  "data",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
]);

export function shouldCopyExampleEntry(path) {
  return !EXAMPLE_SKIPPED.has(basename(path));
}

/**
 * Pack every package in `closure` into `packDir` and return name -> `file:`
 * spec. Always packs fresh: a reused tarball of the same version could carry
 * code from an earlier checkout.
 */
export function packClosure({
  repoRoot,
  closure,
  manifests,
  packDir,
  build = false,
  log = () => {},
}) {
  if (build) {
    for (const name of buildOrder(closure, manifests)) {
      run(`pnpm --filter ${name} run build`, { cwd: repoRoot }, log);
    }
  }
  mkdirSync(packDir, { recursive: true });
  const tarballs = new Map();
  for (const name of closure) {
    const { dir, version } = manifests.get(name);
    const file = `${name.replace("@", "").replace("/", "-")}-${version}.tgz`;
    run(`pnpm pack --pack-destination "${packDir}"`, { cwd: dir }, log);
    if (!existsSync(join(packDir, file))) {
      throw new Error(`pnpm pack did not produce ${file}`);
    }
    tarballs.set(name, `file:${join(packDir, file)}`);
  }
  return tarballs;
}

/**
 * Materialize `examples/<name>` against packed workspace builds: copy it to
 * `consumerDir` (keep that outside the repo so resolution cannot walk into the
 * workspace, as a child of a private folder: `ensurePrivateParent`), point its
 * `@templatical/*` dependencies at the tarballs, then `npm install`.
 */
export function materializeExample({
  repoRoot,
  exampleDir,
  consumerDir,
  packDir,
  build = false,
  log = () => {},
}) {
  ensurePrivateParent(consumerDir);
  const manifestPath = join(exampleDir, "package.json");
  if (!existsSync(manifestPath)) {
    throw new Error(`example has no package.json: ${exampleDir}`);
  }
  const manifests = readWorkspacePackages(repoRoot);
  const exampleManifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const roots = readExampleRoots(exampleManifest, manifests);
  const { closure, transitive } = resolveWorkspaceClosure(roots, manifests);
  log(`closure: ${closure.join(", ")}`);

  const tarballs = packClosure({
    repoRoot,
    closure,
    manifests,
    packDir,
    build,
    log,
  });

  rmSync(consumerDir, { recursive: true, force: true });
  mkdirSync(consumerDir);
  cpSync(exampleDir, consumerDir, {
    recursive: true,
    filter: shouldCopyExampleEntry,
  });
  writeFileSync(
    join(consumerDir, "package.json"),
    `${JSON.stringify(withTarballs(exampleManifest, tarballs, transitive), null, 2)}\n`,
  );
  run(npmInstallCommand(), { cwd: consumerDir }, log);
  return { closure, transitive, consumerDir };
}

const OVERRIDES_NOTE =
  "The dependencies above are exactly what a real consumer writes. These " +
  "overrides pin each transitively-resolved @templatical package to its packed " +
  "workspace build; npm would otherwise fetch the last published copy, which " +
  "predates any symbol added this release. Generated by " +
  "packages/editor/scripts/consumer-fixture.mjs — see its header for why.";

/**
 * Build, pack, materialize and `npm install`. `consumerDir` is a child of a
 * private folder (`ensurePrivateParent`), never a shared temp path itself.
 * Returns the closure it resolved so callers can log what the fixture actually
 * pulled in.
 */
export function materializeConsumer({
  repoRoot,
  fixtureDir,
  consumerDir,
  packDir,
  omitOptional = false,
  log = () => {},
}) {
  ensurePrivateParent(consumerDir);
  if (!existsSync(fixtureDir)) {
    throw new Error(`fixture dir not found: ${fixtureDir}`);
  }

  const manifests = readWorkspacePackages(repoRoot);
  const fixtureManifestText = readFileSync(
    join(fixtureDir, "package.json.tpl"),
    "utf8",
  );
  const roots = readFixtureRoots(JSON.parse(fixtureManifestText));
  const { closure, transitive } = resolveWorkspaceClosure(roots, manifests);

  log(`closure: ${closure.join(", ")}`);
  if (transitive.length > 0)
    log(`pinned transitively: ${transitive.join(", ")}`);

  const tarballs = packClosure({
    repoRoot,
    closure,
    manifests,
    packDir,
    build: true,
    log,
  });

  rmSync(consumerDir, { recursive: true, force: true });
  mkdirSync(consumerDir);
  cpSync(fixtureDir, consumerDir, { recursive: true });

  // The fixture ships its manifest as `package.json.tpl` so syncpack and pnpm
  // don't treat it as a workspace package.
  rmSync(join(consumerDir, "package.json.tpl"));
  const manifest = withTarballs(
    JSON.parse(fixtureManifestText),
    tarballs,
    transitive,
  );
  const consumerPkgPath = join(consumerDir, "package.json");
  writeFileSync(consumerPkgPath, `${JSON.stringify(manifest, null, 2)}\n`);

  installConsumer({ consumerDir, manifest, omitOptional, log });

  return { closure, transitive, consumerPkgPath };
}

/** Keep omitted SDK dependencies separate from build tools' native optionals. */
export function installConsumer({
  consumerDir,
  manifest,
  omitOptional = false,
  log = () => {},
}) {
  if (!omitOptional) {
    run(npmInstallCommand(), { cwd: consumerDir }, log);
    return;
  }
  run(
    npmInstallCommand(["--omit=optional", "--omit=dev"]),
    { cwd: consumerDir },
    log,
  );
  const toolsDir = join(consumerDir, ".consumer-tools");
  mkdirSync(toolsDir, { recursive: true });
  writeFileSync(
    join(toolsDir, "package.json"),
    JSON.stringify(
      {
        name: "consumer-build-tools",
        private: true,
        dependencies: manifest.devDependencies ?? {},
      },
      null,
      2,
    ),
  );
  // Vite needs Rollup's native optional package even while the SDK's optional
  // quality dependency is absent. This install contains build tools only.
  run(npmInstallCommand(), { cwd: toolsDir }, log);
  for (const name of Object.keys(manifest.devDependencies ?? {})) {
    const target = join(consumerDir, "node_modules", name);
    mkdirSync(dirname(target), { recursive: true });
    symlinkSync(join(toolsDir, "node_modules", name), target, "junction");
  }
}

function run(cmd, opts, log) {
  log(`$ ${cmd}`);
  execSync(cmd, { stdio: "inherit", ...opts });
}

/**
 * Where the vanilla consumer is materialized: outside the repo, because a
 * consumer inside it also resolves bare imports from the repo-root
 * node_modules, where pnpm links workspace packages, and then cannot model an
 * optional peer the app did not install. Derived from the checkout path, not
 * random: Playwright re-imports its config in each process, the prepare step
 * and that config must agree, and two worktrees must not share one folder.
 */
export function vanillaConsumerDir(repoRoot) {
  const id = createHash("sha256").update(repoRoot).digest("hex").slice(0, 12);
  return join(tmpdir(), `templatical-e2e-consumer-${id}`, "app");
}

/**
 * Make sure `consumerDir`'s parent is a directory only this user can reach:
 * created here with mode 0700, or already one this user owns with no group or
 * other access and not a symlink. The consumer is deleted and re-created
 * inside it, and its config files are later executed, so another local
 * account must not be able to plant or swap anything on that path.
 */
export function ensurePrivateParent(consumerDir) {
  const parent = dirname(consumerDir);
  try {
    mkdirSync(parent, { mode: 0o700 });
  } catch (error) {
    if (error?.code !== "EEXIST") throw error;
  }
  const uid = typeof process.getuid === "function" ? process.getuid() : null;
  // Every entry above the parent must stay put for the whole run, or another
  // user could rename the path and put their own folder in its place. Each
  // entry, a symlink included, is owned by this user or root; each folder is
  // not group or other writable unless it has the sticky bit (whose owner,
  // trusted here, can still rename). lstat, never stat: a symlink is judged by
  // who can replace it, and every path a symlink resolves through is walked
  // too, component by component, so a chain of links can't skip a folder.
  if (process.platform !== "win32" && uid !== null) {
    const check = (dir) => {
      const entry = lstatSync(dir);
      const trustedOwner = entry.uid === uid || entry.uid === 0;
      const renamable =
        entry.isDirectory() &&
        (entry.mode & 0o022) !== 0 &&
        (entry.mode & 0o1000) === 0;
      if (!trustedOwner || renamable) {
        throw new Error(
          `Refusing to use ${parent}: ${dir} can be changed by another user (owned by someone other than you or root, or group or other writable without the sticky bit).`,
        );
      }
      return entry;
    };
    // No hop limit needed: the mkdirSync above already failed with ELOOP for
    // a path whose symlinks loop, so every chain reached here is finite.
    // Resolved the way the filesystem does, never lexically: `..` steps up
    // from the real folder reached so far, after any symlink before it.
    const walk = (path) => {
      const absolute = isAbsolute(path)
        ? path
        : `${process.cwd()}${sep}${path}`;
      const { root } = parse(absolute);
      let current = root;
      check(current);
      for (const part of absolute.slice(root.length).split(sep)) {
        if (!part || part === ".") continue;
        if (part === "..") {
          current = dirname(current);
          continue;
        }
        current = join(current, part);
        if (check(current).isSymbolicLink()) {
          const target = readlinkSync(current);
          walk(
            isAbsolute(target) ? target : `${dirname(current)}${sep}${target}`,
          );
          current = realpathSync(current);
        }
      }
    };
    walk(dirname(parent));
  }
  const stat = lstatSync(parent);
  const owned = uid === null || stat.uid === uid;
  // Windows reports no meaningful permission bits, so only POSIX checks them.
  const private_ = process.platform === "win32" || (stat.mode & 0o077) === 0;
  if (stat.isSymbolicLink() || !stat.isDirectory() || !owned || !private_) {
    throw new Error(
      `Refusing to use ${parent}: it must be a directory you own with no group or other access. Delete it and try again.`,
    );
  }
  return parent;
}

/** Resolve the repo root from a script in `packages/editor/scripts/`. */
export function repoRootFrom(scriptDir) {
  return resolve(scriptDir, "../../..");
}
