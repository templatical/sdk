import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("scaffold quality installation", () => {
  it("proposes quality with the editor as direct app dependencies", () => {
    const scaffold = readFileSync(
      new URL("../reference/scaffold.md", import.meta.url),
      "utf8",
    );
    const [beforePropose, afterDetect] = scaffold.split("2. **Propose");
    const detect = beforePropose.split("1. **Detect.**")[1];
    const [propose, write] = afterDetect.split("3. **Write.**");

    // Detect is read-only: installing there changes package.json and the
    // lockfile before the user can decline quality or reject the plan.
    expect(detect).toContain("install nothing and edit no file");
    expect(detect).not.toMatch(/\bInstall\b/);

    expect(propose).toMatch(
      /`@templatical\/editor`[\s\S]*`@templatical\/quality`[\s\S]*direct dependencies/,
    );
    expect(propose).toContain("Issues panel and lint badges");
    expect(propose).toContain("wait for a\n   go-ahead");
    expect(write).toMatch(/^\s*Install the approved packages/);
  });
});
