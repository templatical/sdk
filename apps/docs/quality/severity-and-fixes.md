---
description: The four-level severity model (error, warning, info, off) shared by every linter, and how auto-fix LintPatch objects apply as undoable edits.
---

# Severity & fixes

Every linter shares the same severity model and patch shape, so this page covers `lintTemplate`, `lintAccessibility`, `lintStructure`, `lintLinks`, `lintDeliverability`, `lintCompatibility`, and `lintLocalization` together.

## Severity model

Every rule emits a `LintIssue` with one of four severities:

| Severity  | Meaning                                                                           | UI                                                     |
| --------- | --------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `error`   | Hard failure. Recipient may be excluded, or the template is structurally corrupt. | Red dot on canvas, "Errors" group in the Issues panel. |
| `warning` | Likely problem — fix unless you know better.                                      | Yellow dot, "Warnings" group.                          |
| `info`    | Recommendation; not a defect.                                                     | No canvas badge, "Info" group.                         |
| `off`     | Override — disables the rule entirely.                                            | Nothing.                                               |

Severity is configurable per rule via the top-level `LintOptions.rules` map. Each rule's documented default is just the baseline.

```ts
lintAccessibility(content, {
  rules: { "a11y.text-all-caps": "off" },
});
```

Every emitted issue has a required `category` and `message` (problem), `suggestion` (one action) and absolute `reference` URL. `reference` opens the rule's section in the [help pages](/help/), which explain each issue to the person who edits the email. It points to the German pages when `messageLocale` is German and to the English ones otherwise. The rule catalogs hold the technical details. Compatibility findings can also carry affected `clients` and a short `excerpt`; `fix` remains optional. The editor displays the suggestion and a Learn more link.

## Auto-fix

Some rules ship a `fix` patch that the user can apply with one click from the Issues panel. Each patch implements:

```ts
interface LintPatch {
  description: string;
  apply: (ctx: LintPatchContext) => void;
}

interface LintPatchContext {
  getBlock: (blockId: string) => Block | undefined;
  updateBlock: (blockId: string, patch: Partial<Block>) => void;
  updateSettings: (patch: Partial<TemplateSettings>) => void;
  deleteBlock: (blockId: string) => void;
}
```

In the editor, `apply` runs through the existing `editor.updateBlock` / `editor.updateSettings` / `editor.deleteBlock` path — which is wrapped by the history interceptor — so each fix lands as its own undo entry. Users can press Cmd/Ctrl+Z to revert a fix without losing surrounding work.

Headless callers can construct their own `LintPatchContext` and apply patches programmatically. `getBlock` returns the block as the linted language shows it now. The example lints and writes the default language. Its writer assigns into the stored blocks, which hold the default language, so don't reuse it for another language. To fix a non-default language, lint with `contentLocale`, then apply each fix through `useEditor` from `@templatical/core` after `editor.setActiveLocale(contentLocale)`. Pass `editor.updateBlock` and `editor.updateSettings` as the writers, which write that language's layer. `editor.deleteBlock` removes the block from every language, so pass a `deleteBlock` that does nothing there and apply removal fixes from a default-language lint, as the editor does. Have `getBlock` read `resolveLocale(editor.content.value, contentLocale)`. A fix replaces whole fields, so a lookup and a writer in different languages copy one language's text over the other's:

```ts
import { lintTemplate, walkBlocks, type LintIssue } from "@templatical/quality";
import type { Block, TemplateContent } from "@templatical/types";

function findBlock(content: TemplateContent, id: string): Block | undefined {
  let found: Block | undefined;
  walkBlocks(content, (block) => {
    if (block.id === id) found = block;
  });
  return found;
}

// Sections hold columns (Block[][]); wrappers hold blocks (Block[]).
function removeFrom(list: Block[], id: string): boolean {
  const index = list.findIndex((block) => block.id === id);
  if (index >= 0) {
    list.splice(index, 1);
    return true;
  }
  return list.some((block) => {
    const children = (block as { children?: unknown }).children;
    if (!Array.isArray(children)) return false;
    return Array.isArray(children[0])
      ? (children as Block[][]).some((column) => removeFrom(column, id))
      : removeFrom(children as Block[], id);
  });
}

// A fix writes from the content it was linted against, so two fixes from one
// result can undo each other. Lint again after every fix, as the editor does,
// and try each fix once so one that doesn't clear its issue can't loop.
export function applyFixes(content: TemplateContent): void {
  const tried = new Set<string>();
  const key = (issue: LintIssue) =>
    JSON.stringify([issue.ruleId, issue.blockId, issue.fix?.fieldPath]);
  for (;;) {
    const issue = lintTemplate(content).find(
      (candidate) => candidate.fix && !tried.has(key(candidate)),
    );
    if (!issue) return;
    tried.add(key(issue));
    issue.fix!.apply({
      getBlock: (id) => findBlock(content, id),
      updateBlock: (id, patch) => {
        const block = findBlock(content, id);
        if (block) Object.assign(block, patch);
      },
      updateSettings: (patch) => Object.assign(content.settings, patch),
      deleteBlock: (id) => {
        removeFrom(content.blocks, id);
      },
    });
  }
}
```

## Which rules ship a fix?

See the **Auto-fix** column in each catalog. Today's auto-fixable rules:

- Accessibility — `a11y.img-decorative-needs-empty-alt`, `a11y.link-target-blank-no-rel`, `a11y.text-justified`.
- Structure — `structure.empty-section`.
- Links — none. Every link rule is destructive to auto-fix (strip the href, change the protocol) and the right answer depends on intent.
- Deliverability — none.
- Compatibility — none; the appropriate fallback depends on the authored content. The right URL or text depends on the message and sender.

Auto-fixes are added conservatively — only when the right answer is unambiguous. `structure.empty-column`, for example, has no auto-fix because removing an empty column requires changing the section's `columns` layout, and the right answer (merge into a sibling vs. drop the section vs. change the layout key) depends on intent.
