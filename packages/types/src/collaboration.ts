import { SdkError } from "./config";
import type { Operation, OperationErrorCode } from "./operations";

/** Why a writer produced a batch. */
export type BatchOrigin = "edit" | "undo" | "redo" | "ai" | "migration";

/** A batch an editor submits. */
export interface OperationBatch {
  /** A UUID the editor generates; resubmitting the same id applies it once. */
  batchId: string;
  /** The last revision the editor had confirmed when it sent the batch. */
  baseRevision: number;
  /** Template schema version in which the operation payloads were written. */
  schemaVersion: number;
  /** 1–100 operations, applied in order and all or nothing. */
  ops: Operation[];
  /** Why the batch was written. An `ai` batch may be broadcast with an AI actor. */
  origin: BatchOrigin;
}

/** Who made a change. */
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

/** A batch as the backend applied it, at the revision it produced. */
export interface RevisionedBatch {
  revision: number;
  batchId: string;
  schemaVersion: number;
  origin: BatchOrigin;
  actor: CollaborationActor;
  ops: Operation[];
  createdAt?: string;
}

/** One editor session with the template open. */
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

/** Who holds a lock. */
export interface BlockLockHolder {
  sessionId: string;
  type: Extract<ActorType, "user" | "guest" | "mcp">;
  /** The user id, or `guest:{sessionId}`. */
  id: string;
  name: string;
  color: string;
}

/** A block one session holds. */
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

/** Why a backend refused a batch or a lock. */
export type CollaborationConflictCode =
  OperationErrorCode | "lock_lost" | "content_too_large";

function defaultStatus(code: CollaborationConflictCode): number {
  if (code === "invalid_operation") return 422;
  if (code === "content_too_large") return 413;
  return 409;
}

/**
 * A refusal from a collaboration backend. `submit` rejects with one when the
 * batch conflicts (409, or 422 for `invalid_operation`) or is too large (413,
 * `content_too_large`), `locks.acquire` with `block_locked`, `locks.renew`
 * with `lock_lost`. The editor reads only `code`, `holder` and `holders`, so any
 * error carrying those works the same.
 */
export class CollaborationConflict extends SdkError {
  declare readonly code: CollaborationConflictCode;
  /** The operation the backend refused, for a refused batch. */
  readonly opIndex?: number;
  /** Who holds the block, for `block_locked`. */
  readonly holder?: BlockLockHolder;
  /** Who holds locks, for `template_locked`. */
  readonly holders?: BlockLockHolder[];

  constructor(
    message: string,
    options: {
      code: CollaborationConflictCode;
      statusCode?: number;
      opIndex?: number;
      holder?: BlockLockHolder;
      holders?: BlockLockHolder[];
    },
  ) {
    super(message, {
      statusCode: options.statusCode ?? defaultStatus(options.code),
      code: options.code,
    });
    this.name = "CollaborationConflict";
    if (options.opIndex !== undefined) this.opIndex = options.opIndex;
    if (options.holder !== undefined) this.holder = options.holder;
    if (options.holders !== undefined) this.holders = options.holders;
  }
}

/** The realtime connection, as the editor shows it. */
export type CollaborationConnectionState =
  "connected" | "reconnecting" | "offline";

/** What a backend calls while an editor has joined a template. */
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
  onUnlock(event: {
    blockId: string;
    sessionId: string;
    locale?: string | null;
  }): void;
  /** Everyone with the template open, this session included. */
  onMembers(members: CollaborationMember[]): void;
  onConnectionChange(state: CollaborationConnectionState): void;
}

/** What {@link CollaborationProvider.join} resolves with. */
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

/** The session argument of {@link CollaborationProvider.join}. */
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

/** What {@link CollaborationProvider.operationsAfter} resolves with. */
export type OperationsAfterResult =
  | { revision: number; batches: RevisionedBatch[] }
  | { revision: number; resync: true };

/** Which block lock a call is about. Each call gets its own copy. */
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

/** The block-lock methods of {@link CollaborationProvider.locks}. */
export interface CollaborationLocks {
  /** Take the block's lock. Reject with `block_locked` when another session holds it. */
  acquire(target: BlockLockTarget): Promise<BlockLock>;
  /** Extend the lock this session holds. Reject with `lock_lost` when it is gone. */
  renew(target: BlockLockTarget): Promise<BlockLock>;
  /** Let go of the lock this session holds. */
  release(target: BlockLockTarget): Promise<void>;
}

/**
 * The bring-your-own collaboration contract: ordered operations, presence and
 * block locks over your backend.
 *
 * `join` may be called again for the template already joined, after a
 * reconnect: answer with the current revision, locks and members without
 * subscribing twice.
 *
 * `locks` is required: `false` states that the backend has no block locks,
 * and the editor then gets ordered operations without them.
 *
 * `submit` and `locks.acquire` wait for the session's first `join` to settle,
 * so a backend can register the session there. After a `join` that rejected,
 * what waited is sent without a joined session. When the template closes or
 * the page goes away first, only unsent edits are: a waiting lock request and
 * the migration of a stored template are dropped.
 */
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
   * A missing `locks`, or one without all three methods, is an
   * `invalid_config` error at startup.
   */
  locks: false | CollaborationLocks;
  /**
   * A batch of edits from another session landed on the canvas: who made it
   * and the operations. Not called for this editor's own edits, and not for
   * a re-sync that reloads the whole template.
   */
  onRemoteChange?: (change: CollaborationRemoteChange) => void;
}

/** What `onRemoteChange` reports: a batch another session made. */
export interface CollaborationRemoteChange {
  actor: CollaborationActor;
  /**
   * The first locale operation's language, excluding `setDefaultLocale`, otherwise `null`.
   * A `setDefaultLocale` batch reports `null`: it changes the template's default.
   */
  locale: string | null;
  ops: Operation[];
}

const LOCK_METHODS = ["acquire", "renew", "release"] as const;

/**
 * Check a collaboration provider's `locks` before the editor uses it: `false`,
 * or an object with `acquire`, `renew` and `release` functions. Anything else
 * throws an `invalid_config` SdkError naming what is missing, so a provider
 * still written with `acquireLock` / `renewLock` / `releaseLock` fails at
 * startup instead of silently losing block locks.
 */
export function assertCollaborationLocks(
  provider: Pick<CollaborationProvider, "locks">,
): void {
  const locks: unknown = provider.locks;
  if (locks === false) return;
  if (locks === undefined || locks === null || typeof locks !== "object") {
    throw new SdkError(
      "[Templatical] Collaboration: the provider needs `locks`: an object with acquire, renew and release, or `false` for no block locks.",
      { code: "invalid_config" },
    );
  }
  for (const method of LOCK_METHODS) {
    if (typeof (locks as Record<string, unknown>)[method] !== "function") {
      throw new SdkError(
        `[Templatical] Collaboration: \`locks.${method}\` must be a function. Pass \`locks: false\` for no block locks.`,
        { code: "invalid_config" },
      );
    }
  }
}
