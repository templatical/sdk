import type { TemplateContent } from "@templatical/types";
import type { LintIssue, LintOptions, Rule } from "../types";
import { resolveStructureOptions, runRules } from "../run-rules";
import {
  formatStructureMessage,
  type StructureRuleMessageId,
} from "./messages";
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
import { wrapperColorOverBackgroundImage } from "./rules/wrapper-color-over-background-image";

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
  mobileOverrideIgnored,
];

export function lintStructure(
  content: TemplateContent,
  options: LintOptions = {},
): LintIssue[] {
  if (options.disabled === true || options.structure === false) return [];
  const tool = options.structure ?? {};
  const resolved = resolveStructureOptions(
    options.locale,
    tool,
    STRUCTURE_RULES,
  );
  return runRules(content, STRUCTURE_RULES, resolved, (locale, id, params) =>
    formatStructureMessage(locale, id as StructureRuleMessageId, params),
  );
}
