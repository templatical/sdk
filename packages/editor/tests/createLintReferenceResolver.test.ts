import { describe, expect, it, vi } from "vitest";
import { createLintReferenceResolver } from "../src/utils/createLintReferenceResolver";
import type { LintIssue } from "../src/composables/useTemplateLint";

const issue = (ruleId = "a11y.img-missing-alt"): LintIssue => ({
  blockId: "b1",
  ruleId,
  category: "a11y",
  severity: "error",
  message: "Image has no alt text.",
  suggestion: "Describe it.",
  reference: "https://docs.templatical.com/quality/",
});

describe("createLintReferenceResolver", () => {
  it("keeps the issue's own link when unset", () => {
    expect(createLintReferenceResolver(undefined)(issue())).toBe(
      "https://docs.templatical.com/quality/",
    );
  });

  it("returns no link for false", () => {
    expect(createLintReferenceResolver(false)(issue())).toBeNull();
  });

  it("passes the issue to the host and returns its URL", () => {
    const references = vi.fn(
      (found: LintIssue) => `https://help.example.com/${found.ruleId}`,
    );
    const found = issue();
    expect(createLintReferenceResolver(references)(found)).toBe(
      "https://help.example.com/a11y.img-missing-alt",
    );
    expect(references).toHaveBeenCalledWith(found);
  });

  it.each([null, "", "  ", undefined, 7, Promise.resolve("https://x.test")])(
    "hides the link for %s",
    (value) => {
      expect(createLintReferenceResolver(() => value as never)(issue())).toBeNull();
    },
  );

  it("hides the link and reports once per rule when the host throws", () => {
    const onError = vi.fn();
    const resolve = createLintReferenceResolver((found) => {
      if (found.ruleId === "a11y.link-empty") throw "not an Error";
      throw new Error("no help page");
    }, onError);
    expect(resolve(issue())).toBeNull();
    expect(resolve(issue())).toBeNull();
    expect(resolve(issue("a11y.link-empty"))).toBeNull();
    expect(onError.mock.calls.map(([error]) => error)).toEqual([
      new Error("no help page"),
      new Error("not an Error"),
    ]);
  });

  it("hides the link without an onError handler", () => {
    const resolve = createLintReferenceResolver(() => {
      throw new Error("no help page");
    });
    expect(resolve(issue())).toBeNull();
  });
});
