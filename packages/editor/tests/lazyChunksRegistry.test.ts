// @vitest-environment happy-dom
import "./dom-stubs";
import { describe, expect, it } from "vitest";
import * as registry from "../src/lazyChunks";

// Each entry's loader resolves the component its wrapper renders, so a path
// that moved or a named export that went away fails here, not in a session.
describe("the lazy chunk registry", () => {
  const entries = Object.entries(registry);

  it("registers every prefetchable surface", () => {
    expect(entries.map(([name]) => name).sort()).toEqual([
      "aiChatPanelChunk",
      "commentsSidebarChunk",
      "mediaLibraryModalChunk",
      "paragraphEditorChunk",
      "restoreVersionDialogChunk",
      "saveBlockDialogChunk",
      "savedBlocksBrowserChunk",
      "tableCellEditorChunk",
      "testEmailModalChunk",
      "titleEditorChunk",
    ]);
  });

  it.each(entries)(
    "%s loads a Vue component and marks itself loaded",
    async (_name, chunk) => {
      expect(chunk.loaded.value).toBe(false);
      const loaded = (await chunk.load()) as Record<string, unknown>;
      const component = (loaded.default ?? loaded) as Record<string, unknown>;
      expect(
        typeof component.setup === "function" ||
          typeof component.render === "function",
      ).toBe(true);
      expect(chunk.loaded.value).toBe(true);
    },
    30_000,
  );
});
