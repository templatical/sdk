import { richTextFragments } from "../../rich-text-html";
import type { Rule, RuleMeta } from "../../types";
import { extractAnchors } from "../../html-utils";

export const meta: RuleMeta = {
  id: "a11y.link-href-empty",
  reference:
    "https://docs.templatical.com/quality/accessibility/rule-catalog#links",
  severity: "error",
};

export const linkHrefEmpty: Rule = {
  meta,
  block(block) {
    const fragments = richTextFragments(block);
    if (fragments === null) return null;
    const anchors = fragments.flatMap((html) => extractAnchors(html));
    const offender = anchors.find((a) => {
      const href = a.href.trim();
      return href === "" || href === "#";
    });
    if (!offender) return null;
    return { blockId: block.id };
  },
};
