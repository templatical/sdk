import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * `context7-refresh.yml` asks Context7 to re-index the library whenever the
 * folders `context7.json` indexes change on main. A folder added to
 * `context7.json` without a trigger path, or a library renamed in one file
 * only, would leave the refresh silently asking about the wrong thing.
 */
const ROOT = join(import.meta.dirname, "../../..");
const WORKFLOW = readFileSync(
  join(ROOT, ".github/workflows/context7-refresh.yml"),
  "utf8",
);
const CONFIG = JSON.parse(
  readFileSync(join(ROOT, "context7.json"), "utf8"),
) as { url: string; folders: string[] };

/** The step's `run:` block, dedented. */
function runBlock(workflow: string): string {
  const lines = workflow.split("\n");
  const start = lines.findIndex((l) => /^\s+run: \|$/.test(l));
  const indent = lines[start].indexOf("run:") + 2;
  const body: string[] = [];
  for (const l of lines.slice(start + 1)) {
    if (l.trim() !== "" && l.search(/\S/) < indent) break;
    body.push(l.slice(indent));
  }
  return body.join("\n");
}

/**
 * Runs the step with `bash -e`, as Actions does, against a `curl` stub that
 * answers `status` and records its arguments, one per line, in `args`
 * (`null` when curl never ran). `000` exits non-zero, as curl does on a
 * transport error.
 */
function runStep(
  env: Record<string, string>,
  status: string,
): SpawnSyncReturns<string> & { args: string[] | null } {
  const dir = mkdtempSync(join(tmpdir(), "context7-refresh-"));
  try {
    const curl = join(dir, "curl");
    writeFileSync(
      curl,
      `#!/bin/sh\nprintf '%s\\n' "$@" > args.txt\necho '{"message":"stub"}' > response.json\nprintf '${status}'\n[ '${status}' = 000 ] && exit 7\nexit 0\n`,
    );
    chmodSync(curl, 0o755);
    const result = spawnSync("bash", ["-e", "-c", runBlock(WORKFLOW)], {
      cwd: dir,
      encoding: "utf8",
      env: { PATH: `${dir}:${process.env.PATH}`, ...env },
    });
    const argsFile = join(dir, "args.txt");
    const args = existsSync(argsFile)
      ? readFileSync(argsFile, "utf8").split("\n").slice(0, -1)
      : null;
    return { ...result, args };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The `paths:` list under `on.push`, as written. */
export function pushPaths(workflow: string): string[] {
  const block = /^\s{4}paths:\n((?:\s{6}- .+\n)+)/m.exec(workflow);
  if (!block) return [];
  return [...block[1].matchAll(/- "([^"]+)"/g)].map((m) => m[1]);
}

/** Whether a GitHub `paths` glob list matches every file under `folder`. */
export function coversFolder(paths: string[], folder: string): boolean {
  const parts = folder.split("/");
  return paths.some((p) =>
    parts.some(
      (_, i) => p === `${parts.slice(0, i + 1).join("/")}/**` || p === "**",
    ),
  );
}

describe("context7-refresh.yml", () => {
  it("refreshes the library context7.json declares", () => {
    const library = new URL(CONFIG.url).pathname;
    expect(library).toBe("/templatical/sdk");
    const names = [...WORKFLOW.matchAll(/"libraryName":"([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(names).toEqual([library]);
  });

  it("runs on pushes to main that touch every indexed folder and context7.json", () => {
    expect(WORKFLOW).toMatch(/^\s{2}push:\n\s{4}branches: \[main\]$/m);
    const paths = pushPaths(WORKFLOW);
    expect(paths).toContain("context7.json");
    const uncovered = CONFIG.folders.filter((f) => !coversFolder(paths, f));
    expect(uncovered).toEqual([]);
  });

  it("can be run by hand", () => {
    expect(WORKFLOW).toMatch(/^\s{2}workflow_dispatch:$/m);
  });

  it("reads the key only from the CONTEXT7_API_KEY secret, with no token permissions", () => {
    expect(WORKFLOW).toMatch(/^permissions: \{\}$/m);
    expect(WORKFLOW).toContain(
      "CONTEXT7_API_KEY: ${{ secrets.CONTEXT7_API_KEY }}",
    );
    expect(WORKFLOW).not.toMatch(/ctx7sk/);
    expect(WORKFLOW).toContain('-H "Authorization: Bearer $CONTEXT7_API_KEY"');
  });

  it.each([
    ["200", 0, "Context7 answered HTTP 200"],
    ["202", 0, "Context7 answered HTTP 202"],
    ["429", 0, "::warning::Context7 refresh not started (HTTP 429)"],
    ["500", 0, "::warning::Context7 refresh not started (HTTP 500)"],
    ["502", 0, "::warning::Context7 refresh not started (HTTP 502)"],
    ["000", 0, "::warning::Context7 refresh not started (HTTP 000)"],
    ["401", 1, "::error::Context7 refresh failed (HTTP 401)"],
    ["404", 1, "::error::Context7 refresh failed (HTTP 404)"],
  ])("HTTP %s exits %i", (status, code, line) => {
    const result = runStep({ CONTEXT7_API_KEY: "test-key" }, status);
    expect(result.status).toBe(code);
    expect(result.stdout).toContain(line);
  });

  it("POSTs the library as JSON to the refresh endpoint with the key", () => {
    const { args } = runStep({ CONTEXT7_API_KEY: "test-key" }, "200");
    expect(args).not.toBeNull();
    const after = (flag: string) =>
      args!.flatMap((a, i) => (a === flag ? [args![i + 1]] : []));
    expect(after("-X")).toEqual(["POST"]);
    expect(args).toContain("https://context7.com/api/v1/refresh");
    expect(after("-H").sort()).toEqual([
      "Authorization: Bearer test-key",
      "Content-Type: application/json",
    ]);
    const bodies = after("-d");
    expect(bodies).toHaveLength(1);
    expect(JSON.parse(bodies[0])).toEqual({
      libraryName: new URL(CONFIG.url).pathname,
    });
  });

  it("skips with a notice when the secret is unset, without calling Context7", () => {
    const result = runStep({ CONTEXT7_API_KEY: "" }, "401");
    expect(result.args).toBeNull();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(
      "::notice::CONTEXT7_API_KEY is not set; skipping the Context7 refresh.\n",
    );
  });
});

describe("coversFolder", () => {
  it("accepts the folder's own glob or an ancestor's", () => {
    expect(coversFolder(["apps/docs/**"], "apps/docs")).toBe(true);
    expect(coversFolder(["apps/**"], "apps/docs")).toBe(true);
  });

  it("rejects a sibling, a child or a single-level glob", () => {
    expect(coversFolder(["apps/playground/**"], "apps/docs")).toBe(false);
    expect(coversFolder(["apps/docs/guide/**"], "apps/docs")).toBe(false);
    expect(coversFolder(["apps/docs/*"], "apps/docs")).toBe(false);
  });
});
