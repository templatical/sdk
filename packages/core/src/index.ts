// Editor state
export { useEditor } from "./editor";
export type {
  ColumnParent,
  EditorState,
  UseEditorOptions,
  UseEditorReturn,
} from "./editor";

// History (undo/redo)
export { useHistory } from "./history";
export type { UseHistoryOptions, UseHistoryReturn } from "./history";

// Block actions
export { useBlockActions } from "./block-actions";
export type {
  BlockPlacement,
  UseBlockActionsOptions,
  UseBlockActionsReturn,
} from "./block-actions";

// Auto-save
export { useAutoSave, DEFAULT_AUTO_SAVE_DEBOUNCE_MS } from "./auto-save";
export type { UseAutoSaveOptions, UseAutoSaveReturn } from "./auto-save";

// Display condition preview
export { useConditionPreview } from "./condition-preview";
export type {
  ConditionPreviewEditor,
  UseConditionPreviewReturn,
} from "./condition-preview";

// Custom block data source fetching
export { useDataSourceFetch } from "./data-source-fetch";

// History interceptor
export { useHistoryInterceptor } from "./history-interceptor";
export type { HistoryInterceptorEditor } from "./history-interceptor";

// Collaboration: operations from content diffs, their inverses, and the
// controller that runs a session over a CollaborationProvider.
export { diffContent } from "./diff-content";
export { mapLocalizedOperations } from "./localized-operations";
// `invertOperations` lives in @templatical/types (MIT) so the AI kit can return
// inverses; core re-exports it for its own callers.
export { invertOperations } from "@templatical/types";
export { useCollaboration } from "./collaboration";
export type {
  CollaborationApplyOptions,
  CollaborationApplyResult,
  CollaborationEditor,
  CollaborationRemoteResync,
  CollaborationTemplate,
  CollaborationNotice,
  UseCollaborationOptions,
  UseCollaborationReturn,
} from "./collaboration";

// Saved blocks (reusable block groups over a consumer-supplied storage provider)
export { useSavedBlocks } from "./saved-blocks";
export type {
  UseSavedBlocksOptions,
  UseSavedBlocksReturn,
} from "./saved-blocks";
export { createLocalStorageSavedBlocksProvider } from "./saved-blocks-local";
export type { LocalStorageSavedBlocksOptions } from "./saved-blocks-local";

// Media (flat gallery over a consumer-supplied storage provider)
export { createLocalStorageMediaProvider } from "./media-local";
export type { LocalStorageMediaProviderOptions } from "./media-local";

// Version history (over a consumer-supplied storage provider)
export { useVersionHistory } from "./version-history";
export type {
  UseVersionHistoryOptions,
  UseVersionHistoryReturn,
} from "./version-history";

// Comments use a consumer-supplied storage provider. `useCommentListener`
// wires the provider's realtime subscription when one is available.
export { useComments, useCommentListener } from "./comments";
export type {
  UseCommentsOptions,
  UseCommentsReturn,
  UseCommentListenerOptions,
} from "./comments";
