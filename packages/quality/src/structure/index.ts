import { toCurrentTemplate } from "@templatical/types/internal";
import { knownRuleOverrides } from "../rule-ids";
import type { TemplateContent } from "@templatical/types";
import type { LintIssue, LintOptions, Rule } from "../types";
import { resolveStructureOptions, runRules } from "../run-rules";
import { formatIssueMessage } from "../format-issue";
import { duplicateBlockId } from "./rules/duplicate-block-id";
import { emptyColumn } from "./rules/empty-column";
import { emptySection } from "./rules/empty-section";
import { columnWidthsIgnored } from "./rules/column-widths-ignored";
import { mobileOverrideIgnored } from "./rules/mobile-override-ignored";
import { socialIconMissingImage } from "./rules/social-icon-missing-image";
import { heroNotApplied } from "./rules/hero-not-applied";
import { nestedBackgroundImage } from "./rules/nested-background-image";
import { nestedSection } from "./rules/nested-section";
import { sectionColumnMismatch } from "./rules/section-column-mismatch";
import { tableRowSpanMismatch } from "./rules/table-row-span-mismatch";
import { wrapperColorOverBackgroundImage } from "./rules/wrapper-color-over-background-image";
import { colorInvalid, colorNonCanonical, colorAlpha } from "./rules/color";

export const STRUCTURE_RULES: Rule[] = [
  duplicateBlockId,
  emptySection,
  emptyColumn,
  nestedSection,
  sectionColumnMismatch,
  wrapperColorOverBackgroundImage,
  nestedBackgroundImage,
  heroNotApplied,
  columnWidthsIgnored,
  socialIconMissingImage,
  tableRowSpanMismatch,
  mobileOverrideIgnored,
  colorInvalid,
  colorNonCanonical,
  colorAlpha,
];

export function lintStructure(
  content: TemplateContent,
  options: LintOptions = {},
): LintIssue[] {
  content = toCurrentTemplate(content);
  knownRuleOverrides(options.rules);
  if (options.disabled === true || options.structure === false) return [];
  const tool = options.structure ?? {};
  const resolved = resolveStructureOptions(
    options.messageLocale,
    tool,
    STRUCTURE_RULES,
    options.rules,
  );
  return runRules(content, STRUCTURE_RULES, resolved, (locale, id, params) =>
    formatIssueMessage(id, params, locale),
  );
}
