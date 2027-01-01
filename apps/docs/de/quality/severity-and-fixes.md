# Schweregrade & Fixes

Alle Linter teilen sich dasselbe Schweregrad-Modell und dieselbe Patch-Struktur, daher behandelt diese Seite `lintTemplate`, `lintAccessibility`, `lintStructure`, `lintLinks`, `lintDeliverability`, `lintCompatibility` und `lintLocalization` gemeinsam.

## Schweregrad-Modell

Jede Regel emittiert ein `LintIssue` mit einem von vier Schweregraden:

| Schweregrad | Bedeutung                                                                                           | UI                                                           |
| ----------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `error`     | Harter Defekt. Empfänger könnten ausgeschlossen sein, oder das Template ist strukturell beschädigt. | Roter Punkt auf dem Canvas, „Fehler"-Gruppe im Issues-Panel. |
| `warning`   | Wahrscheinliches Problem — beheben, außer Sie wissen es besser.                                     | Gelber Punkt, „Warnungen"-Gruppe.                            |
| `info`      | Empfehlung; kein Defekt.                                                                            | Kein Canvas-Badge, „Hinweise"-Gruppe.                        |
| `off`       | Override — deaktiviert die Regel komplett.                                                          | Nichts.                                                      |

Schweregrade sind pro Regel über die zentrale Map `LintOptions.rules` konfigurierbar. Die dokumentierten Defaults sind nur die Basislinie.

```ts
lintAccessibility(content, {
  rules: { "a11y.text-all-caps": "off" },
});
```

Jedes Issue hat verpflichtend `category` und `message` (Problem), `suggestion` (Handlung) und eine absolute `reference`-URL. `reference` öffnet den Abschnitt der Regel in den [Hilfeseiten](/de/help/), die jedes Issue für die Person erklären, die die E-Mail bearbeitet. Ist `messageLocale` Deutsch, führt der Link zu den deutschen Seiten, sonst zu den englischen. Die technischen Details stehen in den Regelkatalogen. Kompatibilitätsmeldungen können zusätzlich `clients` und `excerpt` enthalten; `fix` bleibt optional.

## Auto-Fix

Einige Regeln liefern einen `fix`-Patch mit, den der Nutzer mit einem Klick aus dem Issues-Panel anwenden kann. Jeder Patch implementiert:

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

Im Editor läuft `apply` über den bestehenden `editor.updateBlock` / `editor.updateSettings` / `editor.deleteBlock`-Pfad — der vom History-Interceptor umschlossen ist — sodass jeder Fix als eigener Undo-Eintrag landet. Nutzer können einen Fix per Cmd/Ctrl+Z rückgängig machen, ohne umliegende Arbeit zu verlieren.

Headless-Aufrufer können einen eigenen `LintPatchContext` konstruieren und Patches programmatisch anwenden. `getBlock` liefert den Block so, wie die geprüfte Sprache ihn aktuell zeigt. Das Beispiel prüft und schreibt die Standardsprache. Sein Writer schreibt direkt in die gespeicherten Blöcke, die die Standardsprache enthalten; verwenden Sie ihn daher nicht für eine andere Sprache. Für eine andere Sprache prüfen Sie mit `contentLocale` und wenden jeden Fix über `useEditor` aus `@templatical/core` an, nachdem Sie `editor.setActiveLocale(contentLocale)` aufgerufen haben. Übergeben Sie `editor.updateBlock` und `editor.updateSettings` als Writer; sie schreiben in die Ebene dieser Sprache. `editor.deleteBlock` entfernt den Block aus allen Sprachen; übergeben Sie dort daher ein `deleteBlock`, das nichts tut, und wenden Sie Entfernungs-Fixes aus einer Prüfung der Standardsprache an, wie es der Editor tut. Lassen Sie `getBlock` aus `resolveLocale(editor.content.value, contentLocale)` lesen. Ein Fix ersetzt ganze Felder, daher kopieren Lookup und Writer in verschiedenen Sprachen den Text der einen Sprache über den der anderen:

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

## Welche Regeln haben einen Fix?

Siehe die **Auto-Fix**-Spalte in den jeweiligen Katalogen. Aktuell mit Auto-Fix:

- Barrierefreiheit — `a11y.img-decorative-needs-empty-alt`, `a11y.link-target-blank-no-rel`, `a11y.text-justified`.
- Struktur — `structure.empty-section`.
- Links — keine. Jede Link-Regel ist beim Auto-Fix destruktiv (Href entfernen, Protokoll ändern), und die richtige Antwort hängt vom Intent ab.
- Kompatibilität — keine; die passende Lösung hängt vom Inhalt ab.
- Zustellbarkeit — keine. Die richtige URL oder der richtige Text hängt von Nachricht und Absender ab.

Auto-Fixes werden konservativ ergänzt — nur wenn die richtige Antwort eindeutig ist. `structure.empty-column` hat z. B. keinen Auto-Fix, weil das Entfernen einer leeren Spalte das `columns`-Layout der Sektion ändern muss und die richtige Antwort (in Nachbar-Spalte zusammenführen vs. Sektion entfernen vs. Layout-Key ändern) von der Intention abhängt.
