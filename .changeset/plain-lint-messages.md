---
"@templatical/quality": patch
"@templatical/editor": patch
---

Lint messages are easier to understand for the person who edits the email, in every bundled language. For example, "A link in this block has an empty or '#' href." is now "A link in this block leads nowhere." Field names, numbers and addresses stay in the text; HTML details such as the empty `href` are left out, and the rule id still identifies the problem. The messages also use the editor's own labels now, such as "Abschnitt" in German. Rule ids and severities are unchanged.
