import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
    expect(read(".github/actions/playwright-image/action.yml")).toContain(
      "node .github/scripts/playwright-image-tag.mjs",
    );
  });
});
