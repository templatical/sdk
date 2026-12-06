import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The Playwright container tag is derived from pnpm-lock.yaml in CI, never
// written into a workflow: a literal goes stale on every Renovate bump of
// @playwright/test and the container jobs then run mismatched browser builds.
const root = join(import.meta.dirname, "../../..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");
const script = join(root, ".github/scripts/playwright-image-tag.mjs");
const runScript = (lockPath: string) =>
  execFileSync(process.execPath, [script, lockPath], {
    encoding: "utf8",
    env: { ...process.env, GITHUB_OUTPUT: "" },
  }).trim();

const ci = read(".github/workflows/ci.yml");
const jobsSection = ci.slice(ci.indexOf("\njobs:\n"));
const containerJobs = jobsSection
  .split(/^(?= {2}[\w-]+:$)/m)
  .slice(1)
  .filter((body) => /^ {4}container:$/m.test(body))
  .map((body) => ({
    job: body.match(/^ {2}([\w-]+):$/m)![1],
    image: body.match(/^ {6}image: (.+)$/m)?.[1],
    needs: (body.match(/^ {4}needs: \[([^\]]*)\]$/m)?.[1] ?? "")
      .split(",")
      .map((n) => n.trim()),
  }));

describe("Playwright CI image", () => {
  it("reads the tag the lockfile resolves", () => {
    const version = read("pnpm-lock.yaml").match(
      /'@playwright\/test':\n\s+specifier: [^\n]+\n\s+version: (\d+\.\d+\.\d+)/,
    )?.[1];
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(runScript(join(root, "pnpm-lock.yaml"))).toBe(`v${version}-jammy`);
  });

  it("appends the tag to GITHUB_OUTPUT, keeping what is there", () => {
    const dir = mkdtempSync(join(tmpdir(), "pw-tag-"));
    try {
      const lock = join(dir, "pnpm-lock.yaml");
      writeFileSync(
        lock,
        "  '@playwright/test':\n    specifier: ^1.2.3\n    version: 1.2.3\n",
      );
      const output = join(dir, "output");
      writeFileSync(output, "other=1\n");
      execFileSync(process.execPath, [script, lock], {
        env: { ...process.env, GITHUB_OUTPUT: output },
      });
      expect(readFileSync(output, "utf8")).toBe("other=1\ntag=v1.2.3-jammy\n");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("fails on a lockfile with no @playwright/test resolution", () => {
    const dir = mkdtempSync(join(tmpdir(), "pw-tag-"));
    try {
      const lock = join(dir, "pnpm-lock.yaml");
      writeFileSync(lock, "lockfileVersion: '9.0'\n");
      expect(() => runScript(lock)).toThrow(/No @playwright\/test resolution/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("runs every container job on the derived tag, never a literal", () => {
    expect(containerJobs.map(({ job }) => job)).toEqual([
      "e2e",
      "e2e-consumer",
      "examples",
    ]);
    for (const { job, image, needs } of containerJobs) {
      expect({ job, image }).toEqual({
        job,
        image:
          "ghcr.io/templatical/playwright:${{ needs.playwright-image.outputs.tag }}",
      });
      expect({ job, needs: needs.includes("playwright-image") }).toEqual({
        job,
        needs: true,
      });
    }
    expect(ci).not.toMatch(/playwright:v\d/);
  });

  it("mirrors through the shared action in both workflows", () => {
    expect(ci).toContain("uses: ./.github/actions/playwright-image");
    const mirror = read(".github/workflows/mirror-playwright.yml");
    expect(mirror).toContain("uses: ./.github/actions/playwright-image");
    expect(mirror).not.toMatch(/TAG:\s*v\d/);
    const action = read(".github/actions/playwright-image/action.yml");
    expect(action).toContain("node .github/scripts/playwright-image-tag.mjs");
    expect(action).toContain(
      'bash .github/scripts/mirror-playwright-image.sh "$TAG" "$FORCE"',
    );
  });
});

// A stub `docker` on PATH logs each call and fails the step its env names.
const mirrorScript = join(root, ".github/scripts/mirror-playwright-image.sh");
const runMirror = (
  args: string[],
  fail: { manifest?: boolean; pull?: boolean; push?: boolean } = {},
) => {
  const dir = mkdtempSync(join(tmpdir(), "pw-mirror-"));
  try {
    const log = join(dir, "calls");
    writeFileSync(log, "");
    const stub = join(dir, "docker");
    writeFileSync(
      stub,
      [
        "#!/usr/bin/env bash",
        'echo "$*" >> "$STUB_LOG"',
        'case "$1" in',
        '  manifest) [ "$FAIL_MANIFEST" = 1 ] && exit 1 ;;',
        '  pull) [ "$FAIL_PULL" = 1 ] && exit 1 ;;',
        '  push) [ "$FAIL_PUSH" = 1 ] && exit 1 ;;',
        "esac",
        "exit 0",
        "",
      ].join("\n"),
    );
    chmodSync(stub, 0o755);
    const result = spawnSync("bash", [mirrorScript, ...args], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        STUB_LOG: log,
        PLAYWRIGHT_MIRROR_BACKOFF_SECONDS: "0",
        FAIL_MANIFEST: fail.manifest ? "1" : "0",
        FAIL_PULL: fail.pull ? "1" : "0",
        FAIL_PUSH: fail.push ? "1" : "0",
      },
    });
    return {
      status: result.status,
      calls: readFileSync(log, "utf8").trim().split("\n").filter(Boolean),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const SRC = "mcr.microsoft.com/playwright:v1.2.3-jammy";
const DST = "ghcr.io/templatical/playwright:v1.2.3-jammy";

describe("mirror-playwright-image.sh", () => {
  it("reuses a tag GHCR already has", () => {
    expect(runMirror(["v1.2.3-jammy"])).toEqual({
      status: 0,
      calls: [`manifest inspect ${DST}`],
    });
  });

  it("copies a tag GHCR doesn't have", () => {
    expect(runMirror(["v1.2.3-jammy"], { manifest: true })).toEqual({
      status: 0,
      calls: [
        `manifest inspect ${DST}`,
        `pull ${SRC}`,
        `tag ${SRC} ${DST}`,
        `push ${DST}`,
      ],
    });
  });

  it("copies an existing tag when forced", () => {
    expect(runMirror(["v1.2.3-jammy", "true"])).toEqual({
      status: 0,
      calls: [`pull ${SRC}`, `tag ${SRC} ${DST}`, `push ${DST}`],
    });
  });

  it("fails after five failed pulls without pushing", () => {
    expect(runMirror(["v1.2.3-jammy", "true"], { pull: true })).toEqual({
      status: 1,
      calls: Array(5).fill(`pull ${SRC}`),
    });
  });

  it("fails when the push fails", () => {
    expect(runMirror(["v1.2.3-jammy", "true"], { push: true })).toEqual({
      status: 1,
      calls: [`pull ${SRC}`, `tag ${SRC} ${DST}`, `push ${DST}`],
    });
  });

  it("fails without a tag", () => {
    expect(runMirror([])).toEqual({ status: 1, calls: [] });
  });
});
