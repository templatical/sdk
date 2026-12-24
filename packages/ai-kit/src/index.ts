// @templatical/ai-kit — bring your own AI backend to the Templatical editor (A1).
//
// This entry is the wire: routes, headers, events, bodies, error statuses and
// limits, plus the contract types from @templatical/types. The client is
// ./client, the server kit ./server, the test kit ./testing; prompts, schemas
// and the test set are files under ./prompts, ./schema and ./eval.

export * from "./wire";

export type {
  AiChatMessage,
  AiChatRequest,
  AiAltTextRequest,
  AiConversationProvider,
  AiChatAttachment,
  AiFixFinding,
  AiMergeTags,
  AiProvider,
  Operation,
  TemplateContent,
  AiAppliedBatch,
  AiErrorCode,
  AiFeatureName,
  AiLimitDetails,
  AiFixRequest,
  AiMergeTag,
  AiMergeTagSyntax,
  AiMessageBatch,
  AiMessageKind,
  AiOperationsResult,
  AiReplay,
  AiReplayContext,
  AiReplayOutcome,
  AiRequestBase,
  AiRewriteHandlers,
  AiRewritePreset,
  AiRewriteRequest,
  AiTurnHandlers,
  AiTurnResult,
} from "@templatical/types";
export {
  CollaborationConflict,
  SdkError,
  ThrottledError,
} from "@templatical/types";
