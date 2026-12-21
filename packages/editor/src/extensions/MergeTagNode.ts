import MergeTagNodeView from "./MergeTagNodeView.vue";
import type { MergeTag, SyntaxPreset } from "@templatical/types";
import {
  builtInPresetOf,
  scanSyntaxMatches,
} from "@templatical/types/internal";
import { getMergeTagLabel, SYNTAX_PRESETS } from "@templatical/types";
import { InputRule, mergeAttributes, Node, PasteRule } from "@tiptap/core";
import { isNodeSelected } from "./isNodeSelected";
import { renderVueNodeView } from "./renderVueNodeView";
import {
  marksAtSelection,
  marksOfReplacedText,
  withMergeTagMarks,
} from "../utils/mergeTagMarks";

export interface MergeTagNodeOptions {
  /**
   * Read live, not captured. `renderHTML` and the input/paste rules resolve a
   * label every time they run, and `editor.setMergeTags` can replace the list
   * while a block is open for editing.
   */
  mergeTags: () => MergeTag[];
  syntax: SyntaxPreset;
}

/**
 * Inserted-node attrs are intentionally limited to `label` + `value`. The
 * `MergeTag` interface also carries optional `group` / `description` for
 * the built-in picker, but those are display-only and must NOT leak into
 * the document JSON — they would bloat templates and pollute serialized
 * state. `Pick<>` makes the constraint explicit at the type level.
 */
export type InsertMergeTagAttrs = Pick<MergeTag, "label" | "value">;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mergeTagNode: {
      insertMergeTag: (attrs: InsertMergeTagAttrs) => ReturnType;
    };
  }
}

export const MergeTagNode = Node.create<MergeTagNodeOptions>({
  name: "mergeTagNode",

  group: "inline",

  inline: true,

  atom: true,

  addOptions() {
    return {
      mergeTags: () => [],
      syntax: SYNTAX_PRESETS.liquid,
    };
  },

  addAttributes() {
    return {
      // Both attributes are state, not markup: `renderHTML()` below emits the
      // canonical `data-merge-tag` / `data-label` pair and `parseHTML` reads
      // only those. `rendered: false` keeps TipTap from also serializing each
      // attribute under its own name, which would put a write-only duplicate
      // of the same data on every tag — invalid on a `<span>`, and paid again
      // through storage, autosave, snapshots and version history.
      label: {
        default: "",
        rendered: false,
        parseHTML: (element) =>
          element.getAttribute("data-label") || element.textContent || "",
      },
      value: {
        default: "",
        rendered: false,
        parseHTML: (element) => element.getAttribute("data-merge-tag") || "",
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-merge-tag]",
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const label = getMergeTagLabel(node.attrs.value, this.options.mergeTags());

    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-merge-tag": node.attrs.value,
        "data-label": label,
      }),
      label,
    ];
  },

  addNodeView() {
    return renderVueNodeView(MergeTagNodeView);
  },

  addCommands() {
    return {
      insertMergeTag:
        (attrs: InsertMergeTagAttrs) =>
        ({ commands, state }) => {
          // Whitelist explicitly — even if a caller smuggles extra keys via
          // a wider type assertion, only label/value reach the node attrs.
          return commands.insertContent(
            withMergeTagMarks(
              {
                type: this.name,
                attrs: { label: attrs.label, value: attrs.value },
              },
              marksAtSelection(state),
            ),
          );
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      Backspace: () => isNodeSelected(this.editor, this.name, "backward"),
      Delete: () => isNodeSelected(this.editor, this.name, "forward"),
    };
  },

  addInputRules() {
    const inputRegex = new RegExp(this.options.syntax.value.source + "$", "");

    return [
      new InputRule({
        find: inputRegex,
        handler: ({ state, range, match }) => {
          const fullValue = match[0];
          const label = getMergeTagLabel(fullValue, this.options.mergeTags());

          const node = this.type
            .create({
              label,
              value: fullValue,
            })
            .mark(marksOfReplacedText(state, range.from));

          state.tr.replaceWith(range.from, range.to, node);
        },
      }),
    ];
  },

  addPasteRules() {
    const syntax = this.options.syntax;
    const find = builtInPresetOf(syntax)
      ? (text: string) =>
          scanSyntaxMatches(text, syntax, "value").map((match) => ({
            index: match.index,
            text: match.value,
          }))
      : new RegExp(syntax.value.source, "g");

    return [
      new PasteRule({
        find,
        handler: ({ state, range, match }) => {
          const fullValue = match[0];
          const label = getMergeTagLabel(fullValue, this.options.mergeTags());

          const node = this.type
            .create({
              label,
              value: fullValue,
            })
            .mark(marksOfReplacedText(state, range.from));

          state.tr.replaceWith(range.from, range.to, node);
        },
      }),
    ];
  },
});
