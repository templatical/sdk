---
"@templatical/template-tools": major
"@templatical/ai-kit": major
"@templatical/quality": major
---

Breaking changes:

- `EDITOR_VERSION` (`@templatical/template-tools/live`) is typed `string` instead of the literal of the current version. The value is unchanged. Code that assigned it to a literal type annotates `string` instead.
- `editingInstructions` and `rewriteInstructions` (`@templatical/ai-kit/server`) and `AI_TEMPLATE_CHANGED_MESSAGE` (`@templatical/ai-kit/client`) are typed `string` instead of their text as a literal type. `FIX_RULE_GUIDANCE` keeps its rule-id keys; each value is typed `string`. The text is unchanged.
- `CANIEMAIL_DATA_DATE` is removed from `@templatical/quality`, with no replacement. Callers that showed the compatibility data's date keep their own copy of it.

A wording change in a prompt, a data refresh or a release no longer changes these packages' public types.
