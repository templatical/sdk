import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
} from "@codemirror/view";
import { EditorState, type Extension } from "@codemirror/state";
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
    history(),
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
