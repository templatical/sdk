import { toCurrentTemplate } from "@templatical/types/internal";
import { knownRuleOverrides } from "../rule-ids";
import type { TemplateContent } from "@templatical/types";
import type { LintIssue, LintOptions, Rule } from "../types";
import { resolveDeliverabilityOptions, runRules } from "../run-rules";
import { formatIssueMessage } from "../format-issue";
import { linkTextDomainMismatch } from "./rules/link-text-domain-mismatch";
import { urlShortener } from "./rules/url-shortener";
import { ipAddressUrl } from "./rules/ip-address-url";
import { lowText } from "./rules/low-text";

export const DELIVERABILITY_RULES: Rule[] = [
  linkTextDomainMismatch,
  urlShortener,
  ipAddressUrl,
  lowText,
];

export function lintDeliverability(
  content: TemplateContent,
  options: LintOptions = {},
): LintIssue[] {
  content = toCurrentTemplate(content);
  knownRuleOverrides(options.rules);
  if (options.disabled === true || options.deliverability === false) return [];
  const tool = options.deliverability ?? {};
  const resolved = resolveDeliverabilityOptions(
    options.messageLocale,
    tool,
    DELIVERABILITY_RULES,
    options.rules,
  );
  return runRules(
    content,
    DELIVERABILITY_RULES,
    resolved,
    (locale, id, params) => formatIssueMessage(id, params, locale),
  );
}
