import { isImage } from "@templatical/types";
import type { Rule, RuleMeta } from "../../types";
import { getDictionary } from "../dictionaries";

export const meta: RuleMeta = {
  id: "a11y.img-linked-no-context",
  reference:
    "https://docs.templatical.com/quality/accessibility/rule-catalog#images",
  severity: "warning",
};

export const imgLinkedNoContext: Rule = {
  meta,
  block(block, _ctx, opts) {
    if (!isImage(block) || block.decorative === true) return null;
    if (!block.linkUrl || block.linkUrl.trim() === "") return null;
    const alt = (block.alt ?? "").trim();
    if (alt === "") return null;
    // NFC composes a decomposed "I" + combining dot into "İ" so the
    // replacement below keeps "VİEW" as one token. The split treats a
    // leftover combining mark as a separator. toLowerCase(), not
    // toLocaleLowerCase(): a host running in Turkish would turn "VIEW"
    // into "vıew".
    const tokens = alt
      .normalize("NFC")
      .replace(/İ/g, "i")
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
    const hints = getDictionary(opts.locale).linkedImageActionHints;
    if (tokens.some((token) => hints.includes(token))) return null;
    return { blockId: block.id };
  },
};
