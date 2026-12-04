// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { isNodeSelected } from "../src/extensions/isNodeSelected";
import { Editor, Node } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";

function createMockEditor(options: {
  fromPos: number;
  toPos: number;
  nodeBeforeType?: string | null;
  nodeAfterType?: string | null;
  selectNode?: (pos: number) => boolean;
}): Editor {
  const $from = {
    pos: options.fromPos,
    nodeBefore: options.nodeBeforeType
      ? { type: { name: options.nodeBeforeType }, nodeSize: 1 }
      : null,
    nodeAfter: options.nodeAfterType
      ? { type: { name: options.nodeAfterType } }
      : null,
  };

  const $to = { pos: options.toPos };

  return {
    state: {
      selection: { $from, $to },
    },
    commands: { setNodeSelection: options.selectNode ?? vi.fn(() => true) },
  } as unknown as Editor;
}

describe("isNodeSelected", () => {
  it.each(["Backspace", "Delete"])(
    "selects the atom on the first %s and deletes it on the second",
    (key) => {
      const atom = Node.create({
        name: "mergeTagNode",
        group: "inline",
        inline: true,
        atom: true,
        parseHTML: () => [{ tag: "span[data-test-atom]" }],
        renderHTML: () => ["span", { "data-test-atom": "" }],
        addKeyboardShortcuts() {
          return {
            Backspace: () => isNodeSelected(this.editor, this.name, "backward"),
            Delete: () => isNodeSelected(this.editor, this.name, "forward"),
          };
        },
      });
      const editor = new Editor({
        element: document.createElement("div"),
        extensions: [StarterKit, atom],
        content: '<p>x<span data-test-atom=""></span>y</p>',
      });
      try {
        editor.commands.setTextSelection(key === "Backspace" ? 3 : 2);
        const press = () =>
          editor.view.someProp("handleKeyDown", (handler) =>
            handler(editor.view, new KeyboardEvent("keydown", { key })),
          );
        press();
        expect(editor.state.selection.from).toBe(2);
        expect(editor.state.selection.to).toBe(3);
        press();
        expect(editor.getHTML()).toBe("<p>xy</p>");
      } finally {
        editor.destroy();
      }
    },
  );

  it("selects the preceding atom on Backspace and the following atom on Delete", () => {
    const selectNode = vi.fn(() => true);
    const editor = createMockEditor({
      fromPos: 3,
      toPos: 3,
      nodeBeforeType: "mergeTagNode",
      nodeAfterType: "mergeTagNode",
      selectNode,
    });

    expect(isNodeSelected(editor, "mergeTagNode", "backward")).toBe(true);
    expect(isNodeSelected(editor, "mergeTagNode", "forward")).toBe(true);
    expect(selectNode.mock.calls).toEqual([[2], [3]]);
  });
  // Regression: previously returned `true` whenever `nodesBetween` found
  // any merge-tag node in the selection range — silently broke
  // Cmd+A + Backspace for any paragraph containing a merge tag (entire
  // deletion was cancelled, nothing happened). Range selections must
  // fall through to default replaceSelection behavior.
  it("returns false for range selections even when they span the target node", () => {
    const editor = createMockEditor({
      fromPos: 0,
      toPos: 10,
    });
    expect(isNodeSelected(editor, "mergeTagNode")).toBe(false);
  });

  it("returns false for range selections regardless of adjacent nodes", () => {
    // Range with cursor-adjacent target: range still wins, returns false.
    const editor = createMockEditor({
      fromPos: 0,
      toPos: 5,
      nodeBeforeType: "mergeTagNode",
      nodeAfterType: "mergeTagNode",
    });
    expect(isNodeSelected(editor, "mergeTagNode")).toBe(false);
  });

  it("returns true when cursor is right after the target node (Backspace)", () => {
    const editor = createMockEditor({
      fromPos: 3,
      toPos: 3,
      nodeBeforeType: "logicMergeTagNode",
    });
    expect(isNodeSelected(editor, "logicMergeTagNode")).toBe(true);
  });

  it("returns true when cursor is right before the target node (Delete)", () => {
    const editor = createMockEditor({
      fromPos: 3,
      toPos: 3,
      nodeAfterType: "mergeTagNode",
    });
    expect(isNodeSelected(editor, "mergeTagNode")).toBe(true);
  });

  it("returns false when cursor is in plain text with no adjacent atom", () => {
    const editor = createMockEditor({
      fromPos: 7,
      toPos: 7,
    });
    expect(isNodeSelected(editor, "mergeTagNode")).toBe(false);
  });

  it("returns false when cursor is at position 0 with no adjacent atom", () => {
    const editor = createMockEditor({
      fromPos: 0,
      toPos: 0,
    });
    expect(isNodeSelected(editor, "mergeTagNode")).toBe(false);
  });

  it("does not check nodeBefore when cursor is at position 0", () => {
    // Edge case: at doc start, `nodeBefore` may be undefined in ProseMirror.
    // The pos > 0 guard prevents a spurious match.
    const editor = createMockEditor({
      fromPos: 0,
      toPos: 0,
      nodeBeforeType: "mergeTagNode",
    });
    expect(isNodeSelected(editor, "mergeTagNode")).toBe(false);
  });

  it("returns false when adjacent node is a different type", () => {
    const editor = createMockEditor({
      fromPos: 3,
      toPos: 3,
      nodeBeforeType: "paragraph",
    });
    expect(isNodeSelected(editor, "mergeTagNode")).toBe(false);
  });

  it("works for both merge tag node types with the same function", () => {
    const mergeEditor = createMockEditor({
      fromPos: 5,
      toPos: 5,
      nodeAfterType: "mergeTagNode",
    });
    const logicEditor = createMockEditor({
      fromPos: 5,
      toPos: 5,
      nodeAfterType: "logicMergeTagNode",
    });

    expect(isNodeSelected(mergeEditor, "mergeTagNode")).toBe(true);
    expect(isNodeSelected(logicEditor, "logicMergeTagNode")).toBe(true);
    expect(isNodeSelected(mergeEditor, "logicMergeTagNode")).toBe(false);
    expect(isNodeSelected(logicEditor, "mergeTagNode")).toBe(false);
  });
});
