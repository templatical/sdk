import type { LintIssue } from "./types";

const DOCS = "https://docs.templatical.com";

/** The help page that explains each category's rules. */
const HELP_PAGES: Record<LintIssue["category"], string> = {
  a11y: "accessibility",
  structure: "layout",
  link: "links",
  deliverability: "spam-filters",
  compat: "email-apps",
  localization: "languages",
};

/**
 * The help page section for a rule, written for the person who edits the
 * email. Its anchor is the rule id with a hyphen for the dot. German messages
 * link to the German page; every other language links to English.
 */
export function helpUrl(ruleId: string, locale: string): string {
  const category = ruleId.split(".")[0] as LintIssue["category"];
  const language = locale.toLowerCase().split("-")[0] === "de" ? "/de" : "";
  return `${DOCS}${language}/help/${HELP_PAGES[category]}#${ruleId.replace(".", "-")}`;
}
