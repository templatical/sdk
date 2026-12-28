#!/usr/bin/env node
// Public surfaces the API reports can't see, snapshotted next to them under
// `packages/<pkg>/etc/*.surface.json`:
//
//   editor/etc/theme-tokens.surface.json         --tpl-user-* names the editor reads
//   media-library/etc/theme-tokens.surface.json  the same for the standalone library
//   quality/etc/rules.surface.json               every rule id and its default severity
//   template-tools/etc/cli-json.surface.json     each CLI command's --json shape and exit code
//
//   node packages/editor/scripts/surface-snapshots.mjs            check (CI): fail on any difference
//   node packages/editor/scripts/surface-snapshots.mjs --update   rewrite the snapshots
//
// `pnpm run api:check` / `api:update` run it after the API reports. Needs a
// build: rule metadata and the CLI come from `dist/`.
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { format } from "prettier";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const packagesDir = join(repoRoot, "packages");

/** The `--tpl-user-*` custom properties a stylesheet reads, sorted. */
export function themeTokens(css) {
  const names = new Set();
  for (const match of css
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    // A CSS name character: ASCII word or hyphen, any non-ASCII code point,
    // or an escape (`\` and the next character), so names are read whole.
    .matchAll(/var\(\s*(--tpl-user-(?:[\w-]|[^\x00-\x7F]|\\[\s\S])+)/gu))
    names.add(match[1]);
  return [...names].sort();
}

/**
 * The shape of a JSON value as sorted `path: type` lines. Array elements
 * merge under `path[]`; a path in `opaque` records only its type (a whole
 * template, an MJML document), so the snapshot follows the CLI's own fields.
 */
export function jsonShape(value, opaque = []) {
  const lines = new Set();
  const walk = (node, path) => {
    const type =
      node === null ? "null" : Array.isArray(node) ? "array" : typeof node;
    lines.add(`${path || "$"}: ${type}`);
    if (opaque.includes(path)) return;
    if (Array.isArray(node)) for (const item of node) walk(item, `${path}[]`);
    else if (type === "object")
      for (const [key, child] of Object.entries(node))
        walk(child, path ? `${path}.${key}` : key);
  };
  walk(value, "");
  return [...lines].sort();
}

const TEMPLATE = join(
  repoRoot,
  "skills/templatical/reference/examples/welcome.json",
);

const QUOTE_BLOCK = {
  type: "quote",
  name: "Quote",
  fields: [{ key: "text", label: "Text", type: "textarea", default: "Hi" }],
  template: '<table role="presentation"><tr><td>{{ text }}</td></tr></table>',
};

/** One `--json` run per contract the CLI documents. Paths are relative to a scratch folder. */
const CLI_CASES = [
  // The schema itself is guarded by template-tools' schema-freshness test;
  // here only the command's exit code and output type count.
  { name: "schema", args: ["schema"], opaque: ["data"] },
  { name: "usage", args: ["validate"] },
  { name: "validate", args: ["validate", "template.json"] },
  { name: "validate (invalid)", args: ["validate", "invalid.json"] },
  { name: "validate (lint issues)", args: ["validate", "lint.json"] },
  { name: "validate --html", args: ["validate", "template.json", "--html"] },
  {
    name: "render",
    args: ["render", "template.json"],
    opaque: ["data.output"],
  },
  {
    name: "render --format html",
    args: ["render", "template.json", "--format", "html"],
    opaque: ["data.output"],
  },
  {
    name: "edit",
    args: [
      "edit",
      "edit.json",
      "--op",
      '{"op":"updateSettings","set":{"width":640}}',
    ],
  },
  { name: "migrate", args: ["migrate", "template.json"], opaque: ["data.content"] },
  { name: "migrate --write", args: ["migrate", "legacy.json", "--write"] },
  {
    name: "migrate --write (current)",
    args: ["migrate", "template.json", "--write"],
  },
  { name: "import --list-formats", args: ["import", "--list-formats"] },
  { name: "import", args: ["import", "newsletter.mjml"] },
  {
    name: "strings export",
    args: ["strings", "export", "localized.json", "--locale", "de"],
  },
  {
    name: "strings export --out",
    args: [
      "strings",
      "export",
      "localized.json",
      "--locale",
      "de",
      "--out",
      "exported.json",
    ],
  },
  {
    name: "strings import (rejected)",
    args: ["strings", "import", "localized.json", "strings-rejected.json"],
  },
  {
    name: "strings import",
    args: ["strings", "import", "localized.json", "strings-ok.json"],
  },
  {
    name: "custom-block validate",
    args: ["custom-block", "validate", "quote.json"],
  },
  {
    name: "custom-block validate (issues)",
    args: ["custom-block", "validate", "quote-issues.json"],
  },
  {
    name: "custom-block render",
    args: ["custom-block", "render", "quote.json"],
    opaque: ["data.output"],
  },
  { name: "list", args: ["list"] },
];

// Not covered: custom-block fetch needs a network request. `missing_dependency`
// cannot be produced here: resolveOptional climbs to the monorepo node_modules,
// which has mjml and every importer. live itself (its readiness line with url
// and workingFile, and the alreadyRunning reply) starts a long-running server,
// so its JSON is held by template-tools' tests/cli-live-control.test.ts.
// `usage` is `validate` with no file. `--out` successes put `{ file }` in
// `data`; strings export --out is the case that records that shape.

function cliScratch(bin) {
  const dir = mkdtempSync(join(tmpdir(), "templatical-cli-surface-"));
  const template = JSON.parse(readFileSync(TEMPLATE, "utf8"));
  writeFileSync(join(dir, "template.json"), JSON.stringify(template));
  const { schemaVersion: _version, ...legacy } = template;
  writeFileSync(join(dir, "legacy.json"), JSON.stringify(legacy));
  writeFileSync(join(dir, "edit.json"), JSON.stringify(template));
  writeFileSync(
    join(dir, "invalid.json"),
    JSON.stringify({ ...template, blocks: [{ id: "x", type: "nope" }] }),
  );
  writeFileSync(
    join(dir, "localized.json"),
    JSON.stringify({
      ...template,
      settings: { ...template.settings, locales: ["de"] },
    }),
  );
  const exported = spawnSync(
    process.execPath,
    [
      bin,
      "strings",
      "export",
      "localized.json",
      "--locale",
      "de",
      "--out",
      "strings.json",
      "--json",
    ],
    { cwd: dir, encoding: "utf8" },
  );
  if (exported.status !== 0)
    throw new Error(
      `Could not export strings fixture: ${exported.stderr.trim()}`,
    );
  const strings = JSON.parse(readFileSync(join(dir, "strings.json"), "utf8"));
  if (strings.strings.length === 0)
    throw new Error("The localized fixture has no strings to import.");
  const [first, ...rest] = strings.strings;
  writeFileSync(
    join(dir, "strings-ok.json"),
    JSON.stringify({
      ...strings,
      strings: [{ ...first, text: first.source }, ...rest],
    }),
  );
  writeFileSync(
    join(dir, "strings-rejected.json"),
    JSON.stringify({
      ...strings,
      strings: [
        { ...first, sourceHash: "outdated", text: first.source },
        ...rest,
      ],
    }),
  );
  writeFileSync(
    join(dir, "lint.json"),
    // Every image loses its alt text: a lint error, not a structural one.
    JSON.stringify(template, (key, value) => (key === "alt" ? "" : value)),
  );
  writeFileSync(join(dir, "quote.json"), JSON.stringify(QUOTE_BLOCK));
  writeFileSync(
    join(dir, "quote-issues.json"),
    JSON.stringify({
      ...QUOTE_BLOCK,
      template:
        '<div style="position:absolute"><a href="#">click here</a>{{ text }}</div>',
    }),
  );
  writeFileSync(
    join(dir, "newsletter.mjml"),
    readFileSync(
      join(packagesDir, "import-mjml/src/__tests__/fixtures/newsletter.mjml"),
    ),
  );
  return dir;
}

function cliSnapshot(root) {
  const bin = join(root, "template-tools/dist/bin.js");
  if (!existsSync(bin))
    throw new Error(
      `${relative(repoRoot, bin)} is missing (run \`pnpm run build\` first)`,
    );
  const dir = cliScratch(bin);
  try {
    const snapshot = {};
    for (const { name, args, opaque } of CLI_CASES) {
      const result = spawnSync(process.execPath, [bin, ...args, "--json"], {
        cwd: dir,
        encoding: "utf8",
      });
      let shape;
      try {
        shape = jsonShape(JSON.parse(result.stdout), opaque);
      } catch {
        throw new Error(
          `templatical ${args.join(" ")} --json printed no JSON (exit ${result.status}): ${result.stderr.trim()}`,
        );
      }
      snapshot[name] = { exitCode: result.status, shape };
    }
    return snapshot;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function rulesSnapshot(root) {
  const entry = join(root, "quality/dist/internal.js");
  if (!existsSync(entry))
    throw new Error(
      `${relative(repoRoot, entry)} is missing (run \`pnpm run build\` first)`,
    );
  const quality = await import(pathToFileURL(entry).href);
  const rules = {};
  for (const [name, list] of Object.entries(quality).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    if (!name.endsWith("_RULES") || !Array.isArray(list)) continue;
    for (const rule of list) rules[rule.meta.id] = rule.meta.severity;
  }
  return Object.fromEntries(
    Object.entries(rules).sort(([a], [b]) => a.localeCompare(b)),
  );
}

/** Every snapshot as `{ path, content }`, built from the current sources and `dist/`. */
export async function snapshots(root = packagesDir) {
  const css = (pkg) =>
    readFileSync(join(root, pkg, "src/styles/index.css"), "utf8");
  const json = (value) => format(JSON.stringify(value), { parser: "json" });
  return [
    {
      path: join(root, "editor/etc/theme-tokens.surface.json"),
      content: await json(themeTokens(css("editor"))),
    },
    {
      path: join(root, "media-library/etc/theme-tokens.surface.json"),
      content: await json(themeTokens(css("media-library"))),
    },
    {
      path: join(root, "quality/etc/rules.surface.json"),
      content: await json(await rulesSnapshot(root)),
    },
    {
      path: join(root, "template-tools/etc/cli-json.surface.json"),
      content: await json(cliSnapshot(root)),
    },
  ];
}

export async function run({
  update = false,
  root = packagesDir,
  snapshotSource = snapshots,
} = {}) {
  const stale = [];
  for (const { path, content } of await snapshotSource(root)) {
    const current = existsSync(path) ? readFileSync(path, "utf8") : null;
    if (current === content) continue;
    if (update) writeFileSync(path, content);
    else {
      stale.push(relative(repoRoot, path));
      const diff = spawnSync(
        "git",
        [
          "diff",
          "--no-index",
          "--",
          current === null ? "/dev/null" : path,
          "-",
        ],
        { input: content, encoding: "utf8" },
      );
      console.error(diff.stdout);
    }
  }
  if (stale.length > 0) {
    console.error(
      `A public surface changed: ${stale.join(", ")}.\n` +
        "If the change is intended, run `pnpm run api:update` and commit the files. " +
        "A removed token, rule or field, a changed field type or exit code, or a raised rule severity is breaking and needs a major changeset; an addition or a lowered severity is not.",
    );
    return false;
  }
  console.log(`${update ? "Updated" : "Checked"} the surface snapshots.`);
  return true;
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  const ok = await run({ update: process.argv.includes("--update") });
  process.exit(ok ? 0 : 1);
}
