import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// `v1` is the 1.0 integration branch: breaking and large changes merge there
// and reach main in one release PR. Without these triggers a PR into v1 would
// merge with no CI run and no review.
const root = join(import.meta.dirname, "../../..");
const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
const coderabbit = readFileSync(join(root, ".coderabbit.yaml"), "utf8");

describe("the v1 integration branch", () => {
  it("runs CI for pushes to and pull requests into v1", () => {
    const on = ci.slice(ci.indexOf("\non:"), ci.indexOf("\nconcurrency:"));
    expect(on).toMatch(/push:\s*\n\s*branches: \[main, v1\]/);
    expect(on).toMatch(/pull_request:[\s\S]*?branches: \[main, v1\]/);
  });

  it("has CodeRabbit review pull requests into v1", () => {
    expect(coderabbit).toMatch(/base_branches:\s*\n\s*- "v1"/);
  });
});
