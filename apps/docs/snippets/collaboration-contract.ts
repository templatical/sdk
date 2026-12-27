import {
  applyOperations,
  OperationError,
  TemplateSchemaVersionError,
  type Operation,
  type OperationErrorCode,
  type TemplateContent,
} from "@templatical/types";

export type BatchOrigin = "edit" | "undo" | "redo" | "ai" | "migration";

export interface OperationBatch {
  /** A UUID the editor generates; resubmitting the same id applies it once. */
  batchId: string;
  /** The last revision the editor had confirmed when it sent the batch. */
  baseRevision: number;
  /** Template schema version in which the operation payloads were written. */
  schemaVersion: number;
  /** 1–100 operations, applied in order and all or nothing. */
  ops: Operation[];
  /** Why the batch was written. */
  origin: BatchOrigin;
}

/** A backend checks these wire fields before applying or echoing a batch. */
export function submittedBatchFieldRefusal(batch: OperationBatch): {
  code: "schema_version_unsupported" | "invalid_operation";
  message: string;
} | null {
  if (!Number.isInteger(batch.schemaVersion))
    return {
      code: "schema_version_unsupported",
      message: "Batch schemaVersion must be an integer.",
    };
  if (!["edit", "undo", "redo", "ai", "migration"].includes(batch.origin))
    return { code: "invalid_operation", message: "Batch origin is invalid." };
  return null;
}

/** Apply a submitted batch; a newer stored document is a non-retryable refusal. */
export function applySubmittedOperations(
  content: TemplateContent,
  batch: OperationBatch,
):
  | { content: TemplateContent }
  | {
      refusal: {
        status: 409 | 422;
        code: "schema_version_unsupported" | "invalid_operation";
        message: string;
      };
    } {
  const fieldRefusal = submittedBatchFieldRefusal(batch);
  if (fieldRefusal)
    return {
      refusal: {
        status: fieldRefusal.code === "schema_version_unsupported" ? 409 : 422,
        ...fieldRefusal,
      },
    };
  try {
    return {
      content: applyOperations(content, batch.ops, {
        schemaVersion: batch.schemaVersion,
      }),
    };
  } catch (error) {
    // A newer stored document throws TemplateSchemaVersionError; a newer
    // batch throws an OperationError with the same code.
    const unsupported =
      error instanceof TemplateSchemaVersionError ||
      (error instanceof OperationError &&
        error.code === "schema_version_unsupported");
    if (!unsupported) throw error;
    return {
      refusal: {
        status: 409,
        code: "schema_version_unsupported",
        message: error.message,
      },
    };
  }
}

export type ActorType = "user" | "guest" | "mcp" | "api" | "ai";

export interface CollaborationActor {
  type: ActorType;
  /**
   * The user id, `guest:{sessionId}` for a guest, `null` for `api`. For `mcp`,
   * the id of the user the agent acts for; for `ai`, of the user who asked.
   */
  id: string | null;
  /** For `mcp` and `ai`, the name of the user the agent or the AI acts for. */
  name: string;
  /**
   * `null` when no editor session made the change (`api`, `mcp`). For `ai`,
   * the session that asked: that editor shows the outline and no notice.
   */
  sessionId: string | null;
  /**
   * For `mcp` only: the agent's name (`Claude`, `Cursor`, …). The editor names
   * it in the notice it shows for the batch ("Claude for Ada changed 3
   * blocks"), as text. A backend that lets agents edit sends it with every
   * agent batch, broadcast and catch-up alike.
   */
  client?: string;
}

export interface RevisionedBatch {
  revision: number;
  batchId: string;
  schemaVersion: number;
  origin: BatchOrigin;
  actor: CollaborationActor;
  ops: Operation[];
  createdAt?: string;
}

export interface CollaborationMember {
  sessionId: string;
  /** `null` for a guest. */
  id: string | null;
  name: string;
  type: Extract<ActorType, "user" | "guest">;
  avatarUrl?: string;
  /** A CSS colour the backend picks, so it is the same on every screen. */
  color: string;
}

export interface BlockLockHolder {
  sessionId: string;
  type: Extract<ActorType, "user" | "guest" | "mcp">;
  /** The user id, or `guest:{sessionId}`. */
  id: string;
  name: string;
  color: string;
}

export interface BlockLock {
  blockId: string;
  /** The language held; absent or `null` holds the default language and structure. */
  locale?: string | null;
  holder: BlockLockHolder;
  /**
   * ISO 8601. Renewals aren't broadcast, so another session's lock is dropped
   * when it is released or its session leaves, never by this time.
   */
  expiresAt: string;
}

export type CollaborationConflictCode =
  OperationErrorCode | "lock_lost" | "content_too_large";

export type CollaborationConnectionState =
  "connected" | "reconnecting" | "offline";

export interface CollaborationHandlers {
  /** Another session's batch, or one this session can't attribute to itself. */
  onBatch(batch: RevisionedBatch): void;
  /**
   * The content changed in a way batches don't describe: fetch it again.
   * `actor` is who changed it, when the backend knows: the editor names an
   * agent's re-sync (`type: "mcp"`) in a notice ("Claude for Ada updated the
   * template").
   */
  onResync(event: { revision: number; actor?: CollaborationActor }): void;
  onLock(lock: BlockLock): void;
  onUnlock(event: { blockId: string; sessionId: string; locale?: string | null; }): void;
  /** Everyone with the template open, this session included. */
  onMembers(members: CollaborationMember[]): void;
  onConnectionChange(state: CollaborationConnectionState): void;
}

export interface CollaborationJoin {
  /** The template's current revision. */
  revision: number;
  /** Unexpired locks. */
  locks: BlockLock[];
  /** Everyone with the template open, this session included; empty without presence. */
  members: CollaborationMember[];
  /** Stop receiving events for this template. */
  leave(): void;
}

export interface CollaborationJoinSession {
  /** This editor's session id, a UUID the editor makes. */
  sessionId: string;
  /**
   * Aborted when the editor no longer wants this `join`'s result: it closed
   * the template (another template is loaded, or the editor is destroyed),
   * or it called `join` again for the same template (a reconnect) first.
   * Stop subscribing, skip any remaining request and reject; the editor
   * ignores the rejection. An abort can still arrive just after `join`
   * resolves. Once the template is closed, the editor calls a late
   * result's `leave()` as well, each `leave` at most once, so an abort and
   * `leave()` must be safe together. While the template is open, a result
   * the newer `join` replaced is discarded without `leave()`, since the
   * newer call replaces its subscription. Once the editor has taken a
   * result, `leave()` alone ends the subscription.
   */
  signal: AbortSignal;
}

export type OperationsAfterResult =
  | { revision: number; batches: RevisionedBatch[] }
  | { revision: number; resync: true };

export interface BlockLockTarget {
  /** The template the block belongs to. */
  templateId: string;
  /** The block to lock. */
  blockId: string;
  /**
   * The language; absent or `null` means the default language and structure.
   * A provider that ignores `locale` serializes per block.
   */
  locale?: string | null;
}

export interface CollaborationLocks {
  /** Take the block's lock. Reject with `block_locked` when another session holds it. */
  acquire(target: BlockLockTarget): Promise<BlockLock>;
  /** Extend the lock this session holds. Reject with `lock_lost` when it is gone. */
  renew(target: BlockLockTarget): Promise<BlockLock>;
  /** Let go of the lock this session holds. */
  release(target: BlockLockTarget): Promise<void>;
}

export interface CollaborationProvider {
  join(
    templateId: string,
    session: CollaborationJoinSession,
    handlers: CollaborationHandlers,
  ): Promise<CollaborationJoin>;
  submit(
    templateId: string,
    batch: OperationBatch,
  ): Promise<{ revision: number }>;
  operationsAfter(
    templateId: string,
    revision: number,
  ): Promise<OperationsAfterResult>;
  /**
   * Block locks, or `false` for none. With `false` the editor never acquires
   * a lock itself; locks other sessions report through `join()` or `onLock`
   * still keep their blocks from being selected, and the backend still
   * refuses edits to blocks other sessions hold, if it tracks any.
   */
  locks: false | CollaborationLocks;
  /**
   * A batch of edits from another session landed on the canvas: who made it
   * and the operations. Not called for this editor's own edits, and not for
   * a re-sync that reloads the whole template.
   */
  onRemoteChange?: (change: CollaborationRemoteChange) => void;
}

export interface CollaborationRemoteChange {
  actor: CollaborationActor;
  /**
   * The first locale operation's language, excluding `setDefaultLocale`, otherwise `null`.
   * A `setDefaultLocale` batch reports `null`: it changes the template's default.
   */
  locale: string | null;
  ops: Operation[];
}
