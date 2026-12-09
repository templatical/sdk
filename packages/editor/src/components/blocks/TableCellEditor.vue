<script setup lang="ts">
import { useRichTextEditor } from "../../composables/useRichTextEditor";
import { usePopoverRoot } from "../../composables/usePopoverRoot";
import { FONTS_MANAGER_KEY, requireInject } from "../../keys";
import ParagraphToolbar from "./ParagraphToolbar.vue";
import RichTextLinkDialog from "./RichTextLinkDialog.vue";
import RichTextEditorContent from "./RichTextEditorContent.vue";
import { withLinkColor } from "../../utils/linkColorExtension";
import { inlineFontFallbackExtension } from "../../utils/inlineFontFallbackExtension";
import { toTableCellHtml } from "@templatical/types";

const props = defineProps<{
  content: string;
  toolbarPosition: { top: number; left: number };
  /** Stores the cell's HTML; the table writes it into its own `rows`. */
  write: (html: string) => void;
}>();

const emit = defineEmits<{
  (e: "done"): void;
  /** Tab (1) or Shift+Tab (-1): edit the neighbouring cell. */
  (e: "move", step: 1 | -1): void;
}>();

const popoverRoot = usePopoverRoot();
const fontsManager = requireInject(FONTS_MANAGER_KEY, "TableCellEditor");

const {
  editor,
  EditorContent,
  isLoading,
  isEditable,
  initError,
  retry,
  showLinkDialog,
  linkUrl,
  linkColor,
  linkDialogRef,
  canRequestMergeTag,
  canInsertLogicTag,
  openLinkDialog,
  insertLink,
  removeLink,
  closeLinkDialog,
  handleLinkKeydown,
  handleAddMergeTag,
  handleAddLogicTag,
} = useRichTextEditor({
  blockContent: () => props.content,
  writeContent: (html) => props.write(html),
  onDone: () => emit("done"),
  editorName: "TableCellEditor",
  async loadExtensions({
    mergeTags,
    syntax,
    triggerChar,
    autocompleteEnabled,
    suggestionEmptyText,
  }) {
    const [
      { Editor: TiptapEditor, EditorContent: EC },
      { Extension, Node },
      { default: StarterKit },
      { default: LinkExt },
      { default: UnderlineExt },
      { default: SubscriptExt },
      { default: SuperscriptExt },
      { TextStyle },
      { default: Color },
      { default: FontFamily },
      { default: Highlight },
      {
        MergeTagNode,
        MergeTagSuggestion,
        LogicMergeTagNode,
        FontSize,
        LetterSpacing,
        LineBoundaryKeys,
      },
    ] = await Promise.all([
      import("@tiptap/vue-3"),
      import("@tiptap/core"),
      import("@tiptap/starter-kit"),
      import("@tiptap/extension-link"),
      import("@tiptap/extension-underline"),
      import("@tiptap/extension-subscript"),
      import("@tiptap/extension-superscript"),
      import("@tiptap/extension-text-style"),
      import("@tiptap/extension-color"),
      import("@tiptap/extension-font-family"),
      import("@tiptap/extension-highlight"),
      import("../../extensions"),
    ]);

    // A cell holds inline content only: the document takes text and inline
    // nodes directly, with no paragraph, so the stored HTML has no `<p>`.
    const CellKeys = Extension.create({
      name: "tableCellKeys",
      addKeyboardShortcuts() {
        return {
          Enter: ({ editor: e }) => e.commands.setHardBreak(),
          Tab: () => {
            emit("move", 1);
            return true;
          },
          "Shift-Tab": () => {
            emit("move", -1);
            return true;
          },
          Escape: () => {
            emit("done");
            return true;
          },
          "Mod-a": ({ editor: e }) =>
            e.commands.setTextSelection({
              from: 0,
              to: e.state.doc.content.size,
            }),
        };
      },
    });

    return {
      TiptapEditor,
      EC,
      editorProps: {
        // Pasted HTML is brought to what a cell holds, so paragraphs become
        // line breaks instead of being joined into one line.
        transformPastedHTML: (html: string) => toTableCellHtml(html).html,
        // Plain text with line breaks keeps them as hard breaks; the default
        // parser makes a paragraph per line, which a cell has no room for.
        handlePaste: (view, event) => {
          const data = event.clipboardData;
          if (!data || data.types.includes("text/html")) return false;
          const text = data.getData("text/plain").replace(/\r\n?/g, "\n");
          if (!text.includes("\n")) return false;
          const { schema, selection, storedMarks } = view.state;
          // The pasted text takes the formatting at the caret, as typing does.
          const marks = storedMarks ?? selection.$from.marks();
          const nodes = text
            .split("\n")
            .flatMap((line, index) => [
              ...(index > 0
                ? [schema.nodes.hardBreak.create(null, null, marks)]
                : []),
              ...(line ? [schema.text(line, marks)] : []),
            ]);
          view.dispatch(
            view.state.tr
              .replaceWith(selection.from, selection.to, nodes)
              .scrollIntoView(),
          );
          return true;
        },
      },
      extensions: [
        Node.create({ name: "doc", topNode: true, content: "inline*" }),
        StarterKit.configure({
          document: false,
          paragraph: false,
          heading: false,
          codeBlock: false,
          code: false,
          blockquote: false,
          horizontalRule: false,
          bulletList: false,
          orderedList: false,
          listItem: false,
          listKeymap: false,
          trailingNode: false,
          // StarterKit's own link (openOnClick: true) and underline give way
          // to the ones registered below, as in the paragraph editor.
          link: false,
          underline: false,
        }),
        UnderlineExt,
        SubscriptExt,
        SuperscriptExt,
        withLinkColor(LinkExt).configure({
          openOnClick: false,
          HTMLAttributes: {
            target: "_blank",
            rel: "noopener noreferrer",
          },
        }),
        TextStyle,
        Color,
        FontFamily,
        inlineFontFallbackExtension(fontsManager.resolveFontFamily),
        Highlight.configure({ multicolor: true }),
        FontSize,
        LetterSpacing,
        // The getter, not `mergeTags.value`: a snapshot here would pin the
        // extension to the list as it stood when this cell opened.
        MergeTagNode.configure({ mergeTags: () => mergeTags.value, syntax }),
        LogicMergeTagNode.configure({ syntax }),
        LineBoundaryKeys,
        CellKeys,
        ...(autocompleteEnabled && triggerChar && mergeTags.value.length > 0
          ? [
              MergeTagSuggestion.configure({
                mergeTags: () => mergeTags.value,
                char: triggerChar,
                emptyText: suggestionEmptyText,
                popoverRoot,
              }),
            ]
          : []),
      ],
    };
  },
});
</script>

<template>
  <div class="tpl-text-editor-wrapper tpl:relative">
    <ParagraphToolbar
      inline
      :editor="editor"
      :toolbar-position="toolbarPosition"
      :is-loading="isLoading"
      :is-editable="isEditable"
      :can-request-merge-tag="canRequestMergeTag"
      :can-insert-logic-tag="canInsertLogicTag"
      @open-link-dialog="openLinkDialog"
      @add-merge-tag="handleAddMergeTag"
      @add-logic-tag="handleAddLogicTag"
    />

    <RichTextEditorContent
      :editor="editor"
      :editor-content="EditorContent"
      :is-loading="isLoading"
      :init-error="initError"
      @retry="retry"
    />

    <RichTextLinkDialog
      :visible="showLinkDialog"
      :is-editing-link="editor?.isActive('link') ?? false"
      v-model:dialog-ref="linkDialogRef"
      v-model:link-url="linkUrl"
      v-model:link-color="linkColor"
      @close="closeLinkDialog"
      @insert="insertLink"
      @remove="removeLink"
      @keydown="handleLinkKeydown"
    />
  </div>
</template>
