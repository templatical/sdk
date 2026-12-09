import { richTextFragments } from "../../rich-text-html";
import type { Rule, RuleMeta } from "../../types";
import { extractAnchors } from "../../html-utils";
import { getDictionary, normalizeForMatch } from "../dictionaries";

export const meta: RuleMeta = {
  id: "a11y.link-vague-text",
  reference:
    "https://docs.templatical.com/quality/accessibility/rule-catalog#links",
  severity: "warning",
};

export const linkVagueText: Rule = {
  meta,
  block(block, _ctx, opts) {
    const fragments = richTextFragments(block);
    if (fragments === null) return null;

    const phrases = getDictionary(opts.locale).vagueLinkText;
    const anchors = fragments.flatMap((html) => extractAnchors(html));
    const offender = anchors.find((a) => {
      const text = normalizeForMatch(a.text);
      return text !== "" && phrases.includes(text);
    });
    if (!offender) return null;

    return { blockId: block.id, params: { text: offender.text } };
  },
};
