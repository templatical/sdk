import { resolveMobileOverrides } from "@templatical/types/internal";
import type { Rule, RuleMeta } from "../../types";

export const meta: RuleMeta = {
  id: "structure.mobile-override-ignored",
  reference:
    "https://docs.templatical.com/quality/structure/rule-catalog#mobile-overrides",
  severity: "warning",
  messageVariants: ["type", "value", "hero"],
};

/**
 * A block whose `mobile` sets a field phones never see: the block type does
 * not take it, the value is unusable, or it is a hero section's padding. The
 * message names the fields that share the first reason found.
 */
export const mobileOverrideIgnored: Rule = {
  meta,
  block(block) {
    const { ignored } = resolveMobileOverrides(block);
    if (ignored.length === 0) return null;
    const reason = ignored[0].reason;
    const fields = ignored
      .filter((entry) => entry.reason === reason)
      .map((entry) => entry.field)
      .join(", ");
    return { blockId: block.id, messageVariant: reason, params: { fields } };
  },
};
