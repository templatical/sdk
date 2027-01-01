---
"@templatical/quality": minor
"@templatical/editor": minor
---

"Learn more" in the Issues tab now opens help pages written for the person who edits the email. They cover every lint rule in plain English and German, with what the issue means, why it matters and how to fix it.

`LintIssue.reference` points at those pages, `https://docs.templatical.com/help/<page>#<rule-id>` with a hyphen for the dot in the rule id, and at their `/de/` version when `messageLocale` is German. It used to point at the rule catalogs or at a third-party site such as w3.org. Code that compares `reference` with a fixed address needs the new one; `ruleId` is the stable way to recognise a rule.
