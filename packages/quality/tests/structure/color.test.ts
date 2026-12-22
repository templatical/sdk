import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createTitleBlock,
} from "@templatical/types";
import { lintStructure } from "../../src";

describe("structure colour rules", () => {
  it("reports unreadable, non-canonical and alpha colours and fixes canonical spelling", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createTitleBlock({ color: "not-a-colour" }),
      createTitleBlock({ color: "#ABC" }),
      createTitleBlock({ color: "rgba(12, 34, 56, 0.5)" }),
      createTitleBlock({ color: "{{ brand.color }}" }),
    ];
    const issues = lintStructure(content).filter((issue) =>
      issue.ruleId.startsWith("structure.color-"),
    );
    expect(issues.map(({ ruleId, severity }) => [ruleId, severity])).toEqual([
      ["structure.color-invalid", "warning"],
      ["structure.color-non-canonical", "info"],
      ["structure.color-alpha", "info"],
    ]);
    const patches: unknown[] = [];
    issues[1].fix?.apply({
      updateBlock: (_id, patch) => patches.push(patch),
      updateSettings: () => undefined,
      removeBlock: () => undefined,
    });
    expect(patches).toEqual([{ color: "#aabbcc" }]);
  });
});
