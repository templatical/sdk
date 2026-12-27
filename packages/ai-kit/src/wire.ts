import type {
  AiErrorCode,
  AiAltTextRequest,
  AiChatMessage,
  AiChatAttachment,
  AiFixFinding,
  AiMergeTags,
  Operation,
  TemplateContent,
  AiAppliedBatch,
  AiRewritePreset,
} from "@templatical/types";
import {
  TRANSLATION_MAX_CHARS,
  TRANSLATION_MAX_FIELDS,
} from "@templatical/types";

/** Sent as {@link AI_WIRE_HEADER} on every request and response. */
export const AI_WIRE_VERSION = "1";
export const AI_WIRE_HEADER = "Templatical-AI-Wire";
/** The editor session, on turns, alt text, Undo, Redo and replay settlement. */
export const AI_SESSION_HEADER = "Templatical-Session";

export type AiRouteName =
  | "translate"
  | "chat"
  | "fixFinding"
  | "rewrite"
  | "altText"
  | "conversationMessages"
  | "undoMessage"
  | "redoMessage"
  | "clearConversation"
  | "settleReplay";

export interface AiRoute {
  method: "GET" | "POST" | "DELETE";
  /** Relative to the base URL the integrator chooses. */
  path: string;
}

/** The wire's routes (A1 §4). */
export const AI_ROUTES: Readonly<Record<AiRouteName, AiRoute>> = {
  translate: { method: "POST", path: "/templates/{template}/ai/translate" },
  chat: { method: "POST", path: "/templates/{template}/ai/chat" },
  fixFinding: { method: "POST", path: "/templates/{template}/ai/fix-finding" },
  rewrite: { method: "POST", path: "/templates/{template}/ai/rewrite" },
  altText: { method: "POST", path: "/templates/{template}/ai/alt-text" },
  conversationMessages: {
    method: "GET",
    path: "/templates/{template}/ai/conversation-messages",
  },
  undoMessage: {
    method: "POST",
    path: "/templates/{template}/ai/messages/{message}/undo",
  },
  redoMessage: {
    method: "POST",
    path: "/templates/{template}/ai/messages/{message}/redo",
  },
  settleReplay: {
    method: "POST",
    path: "/templates/{template}/ai/messages/{message}/replays/{replayId}",
  },
  clearConversation: {
    method: "DELETE",
    path: "/templates/{template}/ai/conversation",
  },
};

/** The ids a route's path carries. */
export interface AiRouteParams {
  templateId: string;
  messageId?: string;
  replayId?: string;
}

const PATH_PARAMS = {
  template: "templateId",
  message: "messageId",
  replayId: "replayId",
} as const satisfies Record<string, keyof AiRouteParams>;

/** A route's path with its ids filled in, each URI-encoded. */
export function aiRoutePath(route: AiRouteName, params: AiRouteParams): string {
  return AI_ROUTES[route].path.replace(
    /\{(template|message|replayId)\}/g,
    (_, key: keyof typeof PATH_PARAMS) =>
      encodeURIComponent(params[PATH_PARAMS[key]] ?? ""),
  );
}

export interface AiRouteMatch {
  route: AiRouteName;
  templateId: string;
  messageId: string | null;
  replayId?: string;
}

const MATCHERS = (Object.keys(AI_ROUTES) as AiRouteName[]).map((route) => ({
  route,
  method: AI_ROUTES[route].method,
  pattern: new RegExp(
    `${AI_ROUTES[route].path
      .replace("{template}", "([^/]+)")
      .replace("{message}", "([^/]+)")
      .replace("{replayId}", "([^/]+)")}$`,
  ),
  hasMessage: AI_ROUTES[route].path.includes("{message}"),
}));

/**
 * Which route a request is, whatever path the backend mounts the wire under:
 * the route must end the pathname. `null` for anything else.
 */
export function matchAiRoute(
  method: string,
  pathname: string,
): AiRouteMatch | null {
  const upper = method.toUpperCase();
  for (const matcher of MATCHERS) {
    if (matcher.method !== upper) continue;
    const found = matcher.pattern.exec(pathname);
    if (!found) continue;
    try {
      return {
        route: matcher.route,
        templateId: decodeURIComponent(found[1]),
        messageId: matcher.hasMessage ? decodeURIComponent(found[2]) : null,
        ...(matcher.route === "settleReplay"
          ? { replayId: decodeURIComponent(found[3]) }
          : {}),
      };
    } catch (error) {
      if (error instanceof URIError) return null;
      throw error;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Server-sent events: `data: {json}` lines, `: ping` comments
// ---------------------------------------------------------------------------

/** A chunk of the reply (chat, fix) or of the rewritten text. */
export interface AiTextEvent {
  type: "text";
  text: string;
}

/** Operations for the editor to apply (new in A1). */
export interface AiOperationsEvent {
  type: "operations";
  ops: Operation[];
}

/** A batch the backend applied to its copy of the template. */
export interface AiAppliedEvent extends AiAppliedBatch {
  type: "applied";
}

/** The last event of a successful stream. `kind` selects the result. */
export type AiDoneEvent =
  | { type: "done"; kind: "turn"; messageId: string | null }
  | { type: "done"; kind: "rewrite"; html: string }
  | { type: "done"; kind: "alt"; alt: string };

/** The last event of a failed stream; other fields are the error's details. */
export interface AiErrorEvent {
  type: "error";
  /** One of {@link AiWireErrorCode}, or a backend's own code, passed through unchanged. */
  code: AiWireErrorCode | (string & {});
  message: string;
  [detail: string]: unknown;
}

export type AiWireEvent =
  AiTextEvent | AiOperationsEvent | AiAppliedEvent | AiDoneEvent | AiErrorEvent;

// ---------------------------------------------------------------------------
// Request bodies
// ---------------------------------------------------------------------------

export type AiAltTextBody = Omit<AiAltTextRequest, "templateId" | "sessionId">;

export interface AiChatBody {
  locale?: string | null;
  attachments: AiChatAttachment[];
  message: string;
  selectedBlockId: string | null;
  mergeTags: AiMergeTags;
  content: TemplateContent;
  revision: number | null;
}

export interface AiFixFindingBody {
  locale?: string | null;
  finding: AiFixFinding;
  mergeTags: AiMergeTags;
  content: TemplateContent;
  revision: number | null;
}

export interface AiRewriteBody {
  locale?: string | null;
  html: string;
  preset: AiRewritePreset | null;
  /** A BCP 47 tag; set when `preset` is `translate`. */
  targetLocale: string | null;
  instruction: string | null;
  mergeTags: AiMergeTags;
}

/** The multipart fields of chat; mergeTags and content are JSON strings. */
export const AI_CHAT_FIELDS = {
  locale: "locale",
  message: "message",
  selectedBlockId: "selectedBlockId",
  mergeTags: "mergeTags",
  content: "content",
  revision: "revision",
  attachment: "attachment",
} as const;

/** `GET …/conversation-messages`, optionally with `?limit=` and `?cursor=`. */
export interface AiConversationResponse {
  data: AiChatMessage[];
  /**
   * Only when the request sent `?limit=` and more messages follow; sent back
   * as `?cursor=`. At most 1,000 code points, the longest `readAiRequest`
   * accepts. An unpaged request (no `limit`) answers every message and no
   * `nextCursor`.
   */
  nextCursor?: string;
}

/** `POST …/messages/{m}/undo` and `…/redo`. */
export interface AiReplayResponse {
  data:
    | { operations: Operation[]; replayId: string }
    | { batchId: string; revision: number };
}

// ---------------------------------------------------------------------------
// Errors and limits
// ---------------------------------------------------------------------------

/**
 * The HTTP status each code answers with before a stream starts.
 * One object, so the code list exists once: `AiWireErrorCode` is its keys.
 * The value type is a subtype of `Readonly<Record<AiWireErrorCode, number>>`.
 */
export const AI_ERROR_STATUS = {
  feature_unavailable: 403,
  limit_reached: 403,
  rate_limited: 429,
  ai_turn_running: 409,
  content_too_large: 413,
  invalid_ai_output: 422,
  ai_provider_error: 502,
  translation_failed: 502,
  not_found: 404,
  block_exists: 409,
  block_missing: 409,
  anchor_missing: 409,
  precondition_failed: 409,
  block_locked: 409,
  template_locked: 409,
  invalid_operation: 422,
} as const;

/** A code the AI wire answers with, each with its HTTP status in {@link AI_ERROR_STATUS}. */
export type AiWireErrorCode = keyof typeof AI_ERROR_STATUS;

/**
 * Default messages for the codes an AI provider rejects with
 * (`@templatical/types`' `AiErrorCode`). Collaboration and translation
 * statuses keep the message from the throw site.
 */
export const AI_ERROR_MESSAGES: Readonly<Record<AiErrorCode, string>> = {
  feature_unavailable: "This AI feature isn't available.",
  limit_reached: "You've used up your AI allowance for now.",
  rate_limited: "Too many AI requests. Try again in a moment.",
  ai_turn_running: "An AI request is already running on this template.",
  content_too_large: "This template is too large for AI.",
  invalid_ai_output: "The AI couldn't produce a valid result. Try again.",
  ai_provider_error: "AI is unavailable right now. Try again later.",
};

/** The wire's request limits (S7 Y3), shared by the client and the kit. */
export const AI_LIMITS = {
  contentMaxBytes: 200_000,
  messageMaxChars: 4000,
  attachmentsMax: 4,
  attachmentMaxBytes: 5 * 1024 * 1024,
  attachmentsTotalMaxBytes: 10 * 1024 * 1024,
  rewriteHtmlMaxChars: 20_000,
  instructionMaxChars: 500,
  mergeTagsMax: 500,
  opsPerBatchMax: 100,
  translationMaxFields: TRANSLATION_MAX_FIELDS,
  translationMaxChars: TRANSLATION_MAX_CHARS,
} as const;
