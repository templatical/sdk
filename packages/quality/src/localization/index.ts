import {
  defaultLocaleOf,
  resolveLocale,
  type TemplateContent,
} from "@templatical/types";
import { toCurrentTemplate } from "@templatical/types/internal";
import { knownRuleOverrides } from "../rule-ids";
import type { LintIssue, LintOptions } from "../types";
import { resolveOptions, runRules } from "../run-rules";
import { formatIssueMessage } from "../format-issue";
import { LOCALIZATION_RULES } from "./rules";

export { LOCALIZATION_RULES } from "./rules";

export function lintLocalization(
  content: TemplateContent,
  options: LintOptions = {},
): LintIssue[] {
  content = toCurrentTemplate(content);
  knownRuleOverrides(options.rules);
  if (options.disabled === true || options.localization === false) return [];
  const contentLocale = options.contentLocale ?? defaultLocaleOf(content);
  if (contentLocale === defaultLocaleOf(content)) return [];
  // Standalone callers get the same unknown_locale refusal as lintTemplate.
  if (!content.settings.locales?.includes(contentLocale))
    resolveLocale(content, contentLocale);
  const resolved = {
    ...resolveOptions({
      locale: options.messageLocale,
      rules: LOCALIZATION_RULES,
      overrides: options.rules,
      thresholds: undefined,
      nonProductionHosts: undefined,
    }),
    contentLocale,
    customBlocks: options.customBlocks,
    mergeTagSyntax: options.mergeTagSyntax,
  };
  return runRules(content, LOCALIZATION_RULES, resolved, (locale, id, params) =>
    formatIssueMessage(id, params, locale),
  );
}
