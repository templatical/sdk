import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
} from "@codemirror/view";
import {
  Compartment,
  EditorState,
  type Extension,
  type TransactionSpec,
} from "@codemirror/state";
import { json } from "@codemirror/lang-json";
import { javascript } from "@codemirror/lang-javascript";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { foldGutter, bracketMatching } from "@codemirror/language";
import { closeBrackets } from "@codemirror/autocomplete";

/** Holds the undo history, so a new document can start with an empty one. */
const historySlot = new Compartment();

export interface CodeEditorOptions {
  language: "json" | "javascript";
  readOnly: boolean;
  ariaLabel?: string;
}

/** Everything `CodeEditor.vue` configures except its theme and model sync. */
export function codeEditorExtensions(options: CodeEditorOptions): Extension[] {
  return [
    lineNumbers(),
    highlightActiveLine(),
    highlightActiveLineGutter(),
    foldGutter(),
    bracketMatching(),
    closeBrackets(),
    historySlot.of(history()),
    options.language === "javascript"
      ? javascript({ typescript: true })
      : json(),
    EditorState.readOnly.of(options.readOnly),
    EditorView.editable.of(!options.readOnly),
    keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
    // Non-editable content isn't focusable on its own, and Safari doesn't
    // focus a scroll container, so without this a keyboard user can't reach
    // or scroll a read-only snippet.
    ...(options.readOnly
      ? [EditorView.contentAttributes.of({ tabindex: "0" })]
      : []),
    ...(options.ariaLabel
      ? [EditorView.contentAttributes.of({ "aria-label": options.ariaLabel })]
      : []),
  ];
}

/**
 * Replaces the whole document with a value from the parent (another export
 * tab). That isn't an edit, and the history of the previous document must not
 * apply to this one: Undo would write the old text into the new document. So
 * the history is dropped, then started again empty. Dispatch the specs in
 * order.
 */
export function replaceDocument(
  state: EditorState,
  text: string,
): TransactionSpec[] {
  return [
    {
      changes: { from: 0, to: state.doc.length, insert: text },
      effects: historySlot.reconfigure([]),
    },
    { effects: historySlot.reconfigure(history()) },
  ];
}
