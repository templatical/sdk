import { isImage } from "@templatical/types";
import type { Rule, RuleMeta } from "../../types";

export const meta: RuleMeta = {
  id: "a11y.img-alt-is-filename",
  reference:
    "https://docs.templatical.com/quality/accessibility/rule-catalog#images",
  severity: "warning",
};

/**
 * Filename or generated-label shapes. A leading "Screenshot" or "Untitled"
 * is not enough: the rest must be a counter or a number run, or the whole
 * value must end in an image extension. "Screenshot of the account settings
 * page" is a description.
 */
const FILENAME_PATTERNS: RegExp[] = [
  /\.(?:jpe?g|png|gif|webp|svg)$/i,
  /^IMG[_-]?\d+/i,
  /^Untitled(?:[\s._-]*(?:\d+|\(\d+\)))?$/i,
  /^Screen[\s_-]?Shot(?:[\s._()-]*\d[\d\s._()-]*)?$/i,
  /^DSC[_-]?\d+/i,
];

export const imgAltIsFilename: Rule = {
  meta,
  block(block) {
    if (!isImage(block) || block.decorative === true) return null;
    const alt = block.alt?.trim() ?? "";
    if (alt === "") return null;
    if (!FILENAME_PATTERNS.some((re) => re.test(alt))) return null;

    return {
      blockId: block.id,
      params: { alt },
    };
  },
};
