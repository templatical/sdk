import { describe, expect, it } from "vitest";
import { formatIssueMessage, getMessages } from "../src";
import {
  ACCESSIBILITY_RULES,
  COMPATIBILITY_RULES,
  DELIVERABILITY_RULES,
  LINK_RULES,
  LOCALIZATION_RULES,
  STRUCTURE_RULES,
  type Rule,
} from "../src/internal";

/**
 * Message ids the old per-category getters keyed, from origin/v1: a rule with
 * `messageVariants` stores `<id>.<variant>`, and every other rule stores its id.
 */
function messageIds(rules: readonly Rule[]): string[] {
  return rules.flatMap(
    (rule) =>
      rule.meta.messageVariants?.map(
        (variant) => `${rule.meta.id}.${variant}`,
      ) ?? [rule.meta.id],
  );
}

const RULE_MESSAGE_IDS = [
  ...messageIds(ACCESSIBILITY_RULES),
  ...messageIds(STRUCTURE_RULES),
  ...messageIds(LINK_RULES),
  ...messageIds(DELIVERABILITY_RULES),
  ...messageIds(LOCALIZATION_RULES),
  ...messageIds(COMPATIBILITY_RULES),
].sort();

describe("formatIssueMessage", () => {
  it("formats one rule from each category", () => {
    expect(formatIssueMessage("a11y.img-missing-alt")).toEqual({
      message: "Image is missing alt text.",
      suggestion: "Add a short description, or mark the image as decorative.",
    });
    expect(
      formatIssueMessage("structure.duplicate-block-id", { count: 2 }),
    ).toEqual({
      message: "The same block id is used 2 times, so the editor can't tell the blocks apart.",
      suggestion: "Ask your technical team to give each block its own id.",
    });
    expect(
      formatIssueMessage("link.relative-url", { url: "/pricing" }),
    ).toEqual({
      message:
        "The address \"/pricing\" is incomplete, so the link won't work in an email.",
      suggestion: "Use the whole address, starting with https://",
    });
    expect(
      formatIssueMessage("deliverability.low-text", { count: 12, min: 200 }),
    ).toEqual({
      message:
        "This email has images but only 12 characters of text (under 200). Some spam filters score image-heavy emails with little text, and readers who block images see almost nothing.",
      suggestion: "Add text that carries the message.",
    });
    expect(formatIssueMessage("compat.html-script")).toEqual({
      message:
        "Email clients don't run JavaScript, so this <script> element does nothing.",
      suggestion: "Remove the <script> element.",
    });
    expect(
      formatIssueMessage("localization.untranslated", { field: "Title" }),
    ).toEqual({
      message: "This text isn't translated yet (Title).",
      suggestion:
        "Translate it, or leave it to show the default language.",
    });
  });

  it("keys getMessages with every rule message id", () => {
    expect(Object.keys(getMessages("en")).sort()).toEqual(RULE_MESSAGE_IDS);
    expect(Object.keys(getMessages("de")).sort()).toEqual(RULE_MESSAGE_IDS);
    expect(getMessages("en")["compat.html-script"].message).toBe(
      "Email clients don't run JavaScript, so this <script> element does nothing.",
    );
  });

  it("keeps a concrete message type on a catalog entry", () => {
    const alt: string = getMessages("en")["a11y.img-missing-alt"].message;
    expect(alt).toBe("Image is missing alt text.");
  });

  it("rejects a rule id with no category prefix", () => {
    expect(() => formatIssueMessage("nope")).toThrow(
      "Unknown quality rule id: nope",
    );
  });
});
