import { toCurrentTemplate } from "@templatical/types/internal";
import { knownRuleOverrides } from "../rule-ids";
import type { TemplateContent } from "@templatical/types";
import type { LintIssue, LintOptions, Rule } from "../types";
import { resolveLinksOptions, runRules } from "../run-rules";
import { formatIssueMessage } from "../format-issue";
import { javascriptProtocol } from "./rules/javascript-protocol";
import { unsupportedProtocol } from "./rules/unsupported-protocol";
import { malformedMailto } from "./rules/malformed-mailto";
import { malformedTel } from "./rules/malformed-tel";
import { localhostOrStaging } from "./rules/localhost-or-staging";
import { relativeUrl } from "./rules/relative-url";

export const LINK_RULES: Rule[] = [
  javascriptProtocol,
  unsupportedProtocol,
  malformedMailto,
  malformedTel,
  localhostOrStaging,
  relativeUrl,
];

export function lintLinks(
  content: TemplateContent,
  options: LintOptions = {},
): LintIssue[] {
  content = toCurrentTemplate(content);
  knownRuleOverrides(options.rules);
  if (options.disabled === true || options.link === false) return [];
  const tool = options.link ?? {};
  const resolved = resolveLinksOptions(
    options.messageLocale,
    tool,
    LINK_RULES,
    options.rules,
  );
  return runRules(content, LINK_RULES, resolved, (locale, id, params) =>
    formatIssueMessage(id, params, locale),
  );
}
