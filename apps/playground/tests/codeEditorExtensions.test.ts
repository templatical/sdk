import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { undo } from "@codemirror/commands";
import {
  codeEditorExtensions,
  replaceDocument,
} from "../src/codeEditorExtensions";

function stateFor(readOnly: boolean, doc = "const a = 1;"): EditorState {
  return EditorState.create({
    doc,
    extensions: codeEditorExtensions({
      language: "javascript",
      readOnly,
      ariaLabel: "Snippet",
    }),
  });
}

/** The attributes the editor puts on `.cm-content`, merged the way it does. */
function contentAttributes(state: EditorState): Record<string, string> {
  return Object.assign(
    {},
    ...state
      .facet(EditorView.contentAttributes)
      .map((source) =>
        typeof source === "function" ? source(null as never) : source,
      ),
  );
}

describe("CodeEditor extensions", () => {
  it("makes a read-only snippet focusable so a keyboard can reach and scroll it", () => {
    const attributes = contentAttributes(stateFor(true));
    expect(attributes.tabindex).toBe("0");
    expect(attributes["aria-label"]).toBe("Snippet");
  });

  it("leaves an editable document to its own contenteditable focus", () => {
    const attributes = contentAttributes(stateFor(false));
    expect(attributes.tabindex).toBe(undefined);
    expect(attributes["aria-label"]).toBe("Snippet");
  });

  it("undoes clearing an editable document", () => {
    let state = stateFor(false, "<mjml></mjml>");
    state = state.update({
      changes: { from: 0, to: state.doc.length, insert: "" },
    }).state;
    expect(state.doc.toString()).toBe("");

    const undone = undo({
      state,
      dispatch: (tr) => {
        state = tr.state;
      },
    });

    expect(undone).toBe(true);
    expect(state.doc.toString()).toBe("<mjml></mjml>");
  });

  it("starts a document from another tab with no history to undo into", () => {
    let state = stateFor(false, "<mjml></mjml>");
    state = state.update({
      changes: { from: 0, to: state.doc.length, insert: "" },
    }).state;
    // The parent switches to the JSON tab.
    for (const spec of replaceDocument(state, '{"blocks":[]}')) {
      state = state.update(spec).state;
    }
    expect(state.doc.toString()).toBe('{"blocks":[]}');

    const undone = undo({
      state,
      dispatch: (tr) => {
        state = tr.state;
      },
    });

    expect(undone).toBe(false);
    expect(state.doc.toString()).toBe('{"blocks":[]}');

    // Editing the new document still undoes.
    state = state.update({ changes: { from: 0, insert: " " } }).state;
    expect(
      undo({
        state,
        dispatch: (tr) => {
          state = tr.state;
        },
      }),
    ).toBe(true);
    expect(state.doc.toString()).toBe('{"blocks":[]}');
  });
});
