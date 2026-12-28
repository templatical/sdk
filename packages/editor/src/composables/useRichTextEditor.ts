import { useLocaleEditable } from "./useLocaleEditable";
import { useLocalizedDisplay } from "./useLocalizedDisplay";
import type {
  Editor,
  EditorContent as EditorContentComponent,
} from "@tiptap/vue-3";
import type { EditorOptions, Extension, Mark, Node } from "@tiptap/core";
import { useEventListener, useTimeoutFn } from "@vueuse/core";
import {
  inject,
  computed,
  isRef,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
  type Ref,
  type ShallowRef,
} from "vue";
import type { Translations } from "../i18n";
import {
  getSyntaxTriggerChar,
  resolveContentDirection,
} from "@templatical/types";
import { EDITOR_KEY, READ_ONLY_SURFACE_KEY, TRANSLATIONS_KEY } from "../keys";
import { useMergeTag } from "./useMergeTag";
import { useLogicTag } from "./useLogicTag";
import { insertLogicTagSelection } from "../utils/insertLogicTag";
import { useRichTextLinkDialog } from "./useRichTextLinkDialog";
import { logger } from "../utils/logger";

export interface MergeTagContext {
  mergeTags: ReturnType<typeof useMergeTag>["mergeTags"];
  syntax: ReturnType<typeof useMergeTag>["syntax"];
  /** Resolved trigger string; null for a custom syntax without an `opener`. */
  triggerChar: string | null;
  /** Whether the consumer has enabled autocomplete (default true). */
  autocompleteEnabled: boolean;
  /** Localized empty-state label for the autocomplete popup. */
  suggestionEmptyText: string;
}

interface UseRichTextEditorBaseOptions {
  blockContent: () => string;
  loadExtensions: (ctx: MergeTagContext) => Promise<{
    TiptapEditor: typeof Editor;
    EC: typeof EditorContentComponent;
    extensions: (Extension | Mark | Node)[];
    /** ProseMirror props for this editor, such as its own paste handling. */
    editorProps?: Omit<EditorOptions["editorProps"], "attributes">;
  }>;
  onDone: () => void;
  onClickOutsideSideEffect?: (target: HTMLElement) => void;
  editorName?: string;
}

/**
 * Where the editor's HTML goes: a block's `content` through `updateBlock`, or
 * `writeContent` for a field inside a block (a table cell writes its `rows`).
 */
export type UseRichTextEditorOptions = UseRichTextEditorBaseOptions &
  (
    | { blockId: () => string; writeContent?: never }
    | { writeContent: (html: string) => void; blockId?: never }
  );

export interface UseRichTextEditorReturn {
  editor: ShallowRef<Editor | null>;
  EditorContent: ShallowRef<typeof EditorContentComponent | null>;
  isLoading: Ref<boolean>;
  isEditable: Ref<boolean>;
  initError: Ref<string | null>;
  retry: () => void;
  showLinkDialog: Ref<boolean>;
  linkUrl: Ref<string>;
  linkColor: Ref<string>;
  linkDialogRef: Ref<HTMLElement | null>;
  mergeTags: ReturnType<typeof useMergeTag>["mergeTags"];
  canRequestMergeTag: ReturnType<typeof useMergeTag>["canRequestMergeTag"];
  isRequestingMergeTag: ReturnType<typeof useMergeTag>["isRequesting"];
  syntax: ReturnType<typeof useMergeTag>["syntax"];
  canInsertLogicTag: ReturnType<typeof useLogicTag>["canInsertLogicTag"];
  isRequestingLogicTag: ReturnType<typeof useLogicTag>["isRequesting"];
  openLinkDialog: () => void;
  insertLink: () => void;
  removeLink: () => void;
  closeLinkDialog: () => void;
  handleLinkKeydown: (event: KeyboardEvent) => void;
  handleAddMergeTag: () => Promise<void>;
  handleAddLogicTag: () => Promise<void>;
}

export function useRichTextEditor(
  options: UseRichTextEditorOptions,
): UseRichTextEditorReturn {
  const emailEditor = inject(EDITOR_KEY, null);
  const localeEditable = useLocaleEditable();
  const readOnly = inject(READ_ONLY_SURFACE_KEY, null);
  const isEditable = computed(() => localeEditable.value && !readOnly?.value);

  const {
    mergeTags,
    canRequestMergeTag,
    isRequesting: isRequestingMergeTag,
    requestMergeTag,
    syntax,
    autocomplete: autocompleteEnabled,
  } = useMergeTag();

  const {
    canInsertLogicTag,
    isRequesting: isRequestingLogicTag,
    requestLogicTag,
  } = useLogicTag();

  const injectedTranslations = inject(TRANSLATIONS_KEY, null) as
    Translations | Ref<Translations> | null;
  const resolvedTranslations: Translations | null = isRef(injectedTranslations)
    ? injectedTranslations.value
    : injectedTranslations;
  const suggestionEmptyText =
    resolvedTranslations?.mergeTag?.suggestionEmpty ?? "No matching merge tags";
  const triggerChar = getSyntaxTriggerChar(syntax);

  const editor = shallowRef<Editor | null>(null);

  // `content` is a ref on the real editor and absent on headless mounts.
  const localized = emailEditor?.content
    ? useLocalizedDisplay(emailEditor)
    : null;
  const contentDirection = () =>
    resolveContentDirection(localized?.settings.value ?? { locale: "en" });

  watch(contentDirection, (dir) => {
    const el = editor.value?.view.dom;
    if (el) el.setAttribute("dir", dir);
  });

  const {
    showLinkDialog,
    linkUrl,
    linkColor,
    linkDialogRef,
    openLinkDialog,
    insertLink,
    removeLink,
    closeLinkDialog,
    handleLinkKeydown,
  } = useRichTextLinkDialog(editor, syntax, () => isEditable.value);

  watch(isEditable, (editable) => {
    // A locale switch changes editability, not the document. Suppress TipTap’s
    // update event so the previous projection cannot be written into the new locale.
    editor.value?.setEditable(editable, false);
    if (!editable) {
      closeLinkDialog();
      // Re-evaluate suggestion plugins even when both locale projections have
      // identical HTML. No document change means no content update or undo step.
      const instance = editor.value;
      if (instance) instance.view.dispatch(instance.state.tr);
    }
  });

  const { start: startFocusTimeout, stop: stopFocusTimeout } = useTimeoutFn(
    () => editor.value?.commands.focus("end"),
    0,
    { immediate: false },
  );
  const EditorContent = shallowRef<typeof EditorContentComponent | null>(null);
  const isLoading = ref(true);
  const initError = ref<string | null>(null);

  let destroyed = false;

  // The block content this editor last emitted or applied. The content watcher
  // can run mid-transaction: TipTap applies an input rule in two dispatches,
  // and mounting the new node's Vue view between them flushes pending watchers
  // before the second `update`. A watcher run carrying this value is the
  // editor's own echo and must not overwrite the newer document.
  let lastSyncedContent: string | null = null;

  async function initEditor(): Promise<void> {
    initError.value = null;
    isLoading.value = true;

    try {
      const { TiptapEditor, EC, extensions, editorProps } =
        await options.loadExtensions({
          mergeTags,
          syntax,
          triggerChar,
          autocompleteEnabled,
          suggestionEmptyText,
        });

      // Component unmounted while we awaited loadExtensions — bail out
      // before constructing the TipTap editor. Otherwise the editor escapes
      // the onBeforeUnmount destroy hook that already ran.
      if (destroyed) {
        return;
      }

      EditorContent.value = EC;

      const seen = new Map<string, number>();
      extensions.forEach((ext, i) => seen.set(ext.name, i));
      const uniqueExtensions = extensions.filter(
        (ext, i) => seen.get(ext.name) === i,
      );

      const instance = new TiptapEditor({
        extensions: uniqueExtensions,
        content: options.blockContent(),
        editable: isEditable.value,
        editorProps: {
          ...editorProps,
          attributes: {
            dir: contentDirection(),
          },
        },
        onUpdate: ({ editor: e }) => {
          if (destroyed || !isEditable.value) return;
          if (options.writeContent) {
            lastSyncedContent = e.getHTML();
            options.writeContent(lastSyncedContent);
          } else if (emailEditor) {
            lastSyncedContent = e.getHTML();
            emailEditor.updateBlock(options.blockId(), {
              content: lastSyncedContent,
            });
          }
        },
      });

      // A second unmount check covers the gap between `await` resolving and
      // the constructor running.
      if (destroyed) {
        instance.destroy();
        return;
      }

      editor.value = instance;
      isLoading.value = false;
      startFocusTimeout();
    } catch (error) {
      if (destroyed) return;
      logger.error(
        `[${options.editorName ?? "RichTextEditor"}] Failed to initialize TipTap editor:`,
        error,
      );
      initError.value =
        error instanceof Error ? error.message : "Failed to load editor";
      isLoading.value = false;
    }
  }

  function retry(): void {
    editor.value?.destroy();
    editor.value = null;
    initEditor();
  }

  initEditor();

  const stopContentWatch = watch(
    () => options.blockContent(),
    (newContent) => {
      if (!editor.value || newContent === lastSyncedContent) return;
      // The editor now matches this content, so a later change back to what it
      // last emitted (a redo after an undo) is a real change, not an echo.
      lastSyncedContent = newContent;
      const currentContent = editor.value.getHTML();
      if (currentContent !== newContent) {
        editor.value.commands.setContent(newContent, { emitUpdate: false });
      }
    },
  );

  function handleClickOutside(event: MouseEvent): void {
    // Suppress while either built-in picker is open: its modal lives in the
    // popover root (outside .tpl-text-editor-wrapper), so a click on a picker
    // item would otherwise fall through to onDone() and tear the block out of
    // edit mode before the pending insert runs — the insert then no-ops on the
    // `destroyed` guard and nothing lands.
    if (isRequestingMergeTag.value || isRequestingLogicTag.value) return;

    // `event.target` gets retargeted to the shadow host when the editor
    // mounts inside a shadow root and the listener is at `document`
    // level. The host element isn't inside any `.tpl-text-editor-wrapper`,
    // so `target.closest(...)` returns null and we'd fall through to
    // `onDone()` — closing the editor on every click inside the shadow
    // tree (including double-click word-select). Walk the composed path
    // instead: the first HTMLElement is the real innermost clicked
    // element regardless of shadow boundaries.
    const path = event.composedPath();
    const innerTarget = path.find(
      (n): n is HTMLElement => n instanceof HTMLElement,
    );
    if (!innerTarget) return;

    options.onClickOutsideSideEffect?.(innerTarget);

    // The link dialog's color picker teleports to the popover root (outside
    // .tpl-link-dialog) AND renders its wheel inside vanilla-colorful's own
    // shadow DOM. `closest()` can't cross that inner shadow boundary, so a
    // mousedown on the wheel has an `innerTarget` from which
    // `.closest('.tpl-color-popover')` returns null. Match via the composed
    // path instead — it flattens shadow boundaries. Without this, picking a
    // color falls through to onDone(), tearing the block out of edit mode (and
    // unmounting the dialog) before the color is applied.
    const inColorPopover = path.some(
      (n) =>
        n instanceof HTMLElement && n.classList.contains("tpl-color-popover"),
    );

    if (
      innerTarget.closest(".tpl-text-editor-wrapper") ||
      innerTarget.closest(".tpl-text-toolbar") ||
      innerTarget.closest(".tpl-link-dialog") ||
      inColorPopover
    ) {
      return;
    }

    options.onDone();
  }

  useEventListener(document, "mousedown", handleClickOutside);

  onBeforeUnmount(() => {
    destroyed = true;
    stopContentWatch();
    stopFocusTimeout();
    editor.value?.destroy();
  });

  async function handleAddMergeTag(): Promise<void> {
    if (!isEditable.value) return;
    const mergeTag = await requestMergeTag();
    if (destroyed || !isEditable.value) return;
    if (mergeTag && editor.value) {
      editor.value
        .chain()
        .focus()
        .insertMergeTag({
          label: mergeTag.label,
          value: mergeTag.value,
        })
        .run();
    } else {
      editor.value?.commands.focus();
    }
  }

  async function handleAddLogicTag(): Promise<void> {
    if (!isEditable.value) return;
    const item = await requestLogicTag();
    if (destroyed || !isEditable.value) return;
    if (item && editor.value) {
      insertLogicTagSelection(editor.value, item, syntax);
    } else {
      editor.value?.commands.focus();
    }
  }

  return {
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
    mergeTags,
    canRequestMergeTag,
    isRequestingMergeTag,
    syntax,
    canInsertLogicTag,
    isRequestingLogicTag,
    openLinkDialog,
    insertLink,
    removeLink,
    closeLinkDialog,
    handleLinkKeydown,
    handleAddMergeTag,
    handleAddLogicTag,
  };
}
