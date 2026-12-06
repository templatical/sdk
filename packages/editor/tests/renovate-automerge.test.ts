import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Patch and minor updates of every dependency type merge on green CI; majors
// wait for review. A dep-type filter on the automerge rule would silently send
// runtime dependency updates back to manual merging.
const { packageRules } = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../renovate.json"), "utf8"),
) as { packageRules: Array<Record<string, unknown>> };

describe("renovate.json automerge", () => {
  it("auto-merges patch and minor updates of every dependency type", () => {
    const rule = packageRules.find((r) => r.automerge === true);
    expect(rule).toEqual({
      description: expect.any(String),
      matchUpdateTypes: ["patch", "minor"],
      automerge: true,
    });
  });

  it("never auto-merges a major", () => {
    const automerging = packageRules.filter((r) => r.automerge === true);
    for (const r of automerging) {
      expect(r.matchUpdateTypes).not.toContain("major");
    }
    expect(
      packageRules.find(
        (r) =>
          Array.isArray(r.matchUpdateTypes) &&
          r.matchUpdateTypes.includes("major"),
      )?.automerge,
    ).toBe(false);
  });
});
