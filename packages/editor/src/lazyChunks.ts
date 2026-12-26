import { lazyChunk } from "./utils/lazyChunk";

/**
 * The lazily loaded surfaces a trigger elsewhere prefetches. Each entry is
 * shared by the trigger (`prefetch()` on hover, focus or selection) and the
 * wrapper that renders it (`loaded` decides between the surface and its
 * loading shell), which is why they live here and not in the wrappers: a
 * second `lazyChunk` for the same file would track its own `loaded` and show a
 * shell for a chunk that is already in memory.
 *
 * This module is in the eager graph. Every entry must stay a dynamic
 * `import()`; a static import here would make the surface eager for every
 * session. Guarded by `tests/cdn-chunk-granularity.test.ts`.
 */
export const aiChatPanelChunk = lazyChunk(
  () => import("./components/ai/AiChatPanel.vue"),
);

export const commentsSidebarChunk = lazyChunk(
  () => import("./components/CommentsSidebar.vue"),
);

export const testEmailModalChunk = lazyChunk(
  () => import("./components/TestEmailModal.vue"),
);

export const saveBlockDialogChunk = lazyChunk(
  () => import("./components/SaveBlockDialog.vue"),
);

export const savedBlocksBrowserChunk = lazyChunk(
  () => import("./components/SavedBlocksBrowserModal.vue"),
);

export const restoreVersionDialogChunk = lazyChunk(
  () => import("./components/RestoreVersionDialog.vue"),
);

export const mediaLibraryModalChunk = lazyChunk(() =>
  import("@templatical/media-library").then((m) => m.MediaLibraryModal),
);

export const titleEditorChunk = lazyChunk(
  () => import("./components/blocks/TitleEditor.vue"),
);

export const paragraphEditorChunk = lazyChunk(
  () => import("./components/blocks/ParagraphEditor.vue"),
);

export const tableCellEditorChunk = lazyChunk(
  () => import("./components/blocks/TableCellEditor.vue"),
);
