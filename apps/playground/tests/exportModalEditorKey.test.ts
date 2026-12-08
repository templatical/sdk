import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// One CodeEditor serves every Export tab. Unkeyed, a tab switch whose text
// matched the previous tab skipped the history reset, so Undo could bring
// another tab's text back. Keying by tab gives each tab its own editor.
const source = readFileSync(
  join(import.meta.dirname, "../src/host/ExportModal.vue"),
  "utf8",
);

describe("Export dialog code editor", () => {
  it("is keyed by the active tab", () => {
    const editor = source.slice(source.indexOf("<CodeEditor"));
    const tag = editor.slice(0, editor.indexOf("/>"));
    expect(tag).toContain(':key="exportTab"');
  });
});
