import { describe, expect, it, vi } from "vitest";
import { createDefaultTemplateContent } from "@templatical/types";
import { lintTemplate, lintAccessibility, lintStructure } from "../src";
import { RULE_IDS } from "../src/rule-ids";
import { ACCESSIBILITY_RULES } from "../src/accessibility";
import { STRUCTURE_RULES } from "../src/structure";
import { LINK_RULES } from "../src/links";
import { DELIVERABILITY_RULES } from "../src/deliverability";
import { COMPATIBILITY_RULES } from "../src/compatibility";
import { LOCALIZATION_RULES } from "../src/localization";

describe("v1 lint options", () => {
  it("keeps typed ids identical to every shipped runtime rule id", () => {
    const runtimeIds = [
      ACCESSIBILITY_RULES,
      STRUCTURE_RULES,
      LINK_RULES,
      DELIVERABILITY_RULES,
      COMPATIBILITY_RULES,
      LOCALIZATION_RULES,
    ]
      .flatMap((rules) => rules.map((rule) => rule.meta.id))
      .sort();
    expect([...RULE_IDS].sort()).toEqual(runtimeIds);
  });
  it("uses one full-id override map in aggregate and category linters", () => {
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "";
    const options = { rules: { "a11y.missing-preheader": "error" as const } };
    expect(
      lintAccessibility(content, options).find(
        (issue) => issue.ruleId === "a11y.missing-preheader",
      )?.severity,
    ).toBe("error");
    expect(
      lintTemplate(content, options).find(
        (issue) => issue.ruleId === "a11y.missing-preheader",
      )?.severity,
    ).toBe("error");
    expect(
      lintStructure(content, { rules: { "structure.empty-section": "off" } }),
    ).toEqual([]);
  });

  it("assigns a category from every issue's rule prefix", () => {
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "";
    const issue = lintTemplate(content).find(
      (item) => item.ruleId === "a11y.missing-preheader",
    );
    expect(issue?.category).toBe("a11y");
  });

  it("warns once for each unknown rule id and ignores it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const content = createDefaultTemplateContent();
    const options = { rules: { "a11y.no-such-rule": "off" } } as never;
    lintAccessibility(content, options);
    lintAccessibility(content, options);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("a11y.no-such-rule");
    expect(warn.mock.calls[0]?.[0]).toContain("does not exist");
    warn.mockRestore();
  });

  it("warns for unknown overrides even when the selected category is off", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    lintAccessibility(createDefaultTemplateContent(), {
      a11y: false,
      rules: { "a11y.not-shipped": "off" },
    } as never);
    expect(warn.mock.calls[0]?.[0]).toContain("a11y.not-shipped");
    warn.mockRestore();
  });
});
