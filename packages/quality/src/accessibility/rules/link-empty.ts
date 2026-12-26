import { richTextFragments } from "../../rich-text-html";
import type { Rule, RuleMeta } from "../../types";
import { extractAnchors } from "../../html-utils";

export const meta: RuleMeta = {
  id: "a11y.link-empty",
  reference:
    "https://docs.templatical.com/quality/accessibility/rule-catalog#links",
  severity: "error",
};

export const linkEmpty: Rule = {
  meta,
  block(block) {
    const fragments = richTextFragments(block);
    if (fragments === null) return null;

    const anchors = fragments.flatMap((html) => extractAnchors(html));
    const offender = anchors.find(
      (anchor) => anchor.text === "" && !anchor.hasImageWithAlt,
    );
    if (!offender) return null;

    return { blockId: block.id };
  },
};
