import type {
  Block,
  BlockLock,
  BlockLockHolder,
  CollaborationActor,
  CollaborationConflictCode,
  CollaborationHandlers,
  CollaborationMember,
  CollaborationProvider,
  CollaborationRemoteChange,
  Operation,
  RevisionedBatch,
  BatchOrigin,
  Template,
  TemplateContent,
  CollaborationConnectionState,
  OperationContext,
} from "@templatical/types";
import {
  applyOperations,
  applyOperationsInPlace,
  CURRENT_SCHEMA_VERSION,
  invertOperations,
  OperationError,
  migrateTemplate,
  safeClone,
} from "@templatical/types";
import {
  assertCollaborationLocks,
  deepEqual,
} from "@templatical/types/internal";
import {
  computed,
  getCurrentScope,
  onScopeDispose,
  ref,
  shallowRef,
  watch,
  type ComputedRef,
  type DeepReadonly,
  type Ref,
} from "@vue/reactivity";
import type { UseEditorReturn } from "./editor";
import { diffContent } from "./diff-content";

/** Typing into one block is sent this long after the last keystroke. */
export const COLLABORATION_TYPING_DEBOUNCE_MS = 300;
/** Typing that never pauses is still sent at least this often. */
export const COLLABORATION_TYPING_MAX_WAIT_MS = 1000;
/** A revision that hasn't arrived after this long is fetched. */
export const COLLABORATION_GAP_TIMEOUT_MS = 1000;
/** A held lock is renewed this often; the backend lets it lapse after 30 s. */
export const COLLABORATION_LOCK_RENEW_MS = 10_000;
/** Waits between attempts at a batch that failed in transit. */
const RETRY_DELAYS_MS = [1000, 2000, 5000, 10_000, 30_000];
/** The snapshot history's depth, kept for the operation history too. */
const DEFAULT_MAX_UNDO = 50;
/** OperationBatch allows 1–100 operations. */
const MAX_BATCH_OPS = 100;

const REFUSAL_CODES: ReadonlySet<string> = new Set<CollaborationConflictCode>([
  "block_exists",
  "block_missing",
  "anchor_missing",
  "precondition_failed",
  "block_locked",
  "template_locked",
  "invalid_operation",
  "lock_lost",
  "content_too_large",
  "schema_version_unsupported",
]);

/** The template fields the controller reads, as the editor's readonly state holds them. */
export type CollaborationTemplate = DeepReadonly<
  Pick<Template, "id" | "revision" | "content">
>;

/** The slice of the editor the controller reads and writes. */
export interface CollaborationEditor {
  state: {
    readonly template: CollaborationTemplate | null;
    readonly selectedBlockId: string | null;
    readonly isLoading: boolean;
  };
  /** The live content the user edits. */
  content: Ref<TemplateContent>;
  selectBlock: (blockId: string | null) => void;
  setContent: (
    content: TemplateContent,
    options?: { markDirty?: boolean },
  ) => void;
  markDirty: () => void;
  /** Distinguishes a committed create/load from a save or a name change. */
  loadVersion?: Readonly<Ref<number>>;
  /** Distinguishes a replacement from create() persisting the current content. */
  contentReplaced?: Readonly<Ref<number>>;
  /**
   * Whether the canvas may hold content the user didn't edit. Without it,
   * `state.isLoading` decides, and edits made during a load aren't sent.
   */
  isReplacing?: Readonly<Ref<boolean>>;
  /** `useEditor`'s: whether its last load of the template migrated it. */
  takeMigratedTemplate?: (templateId: string) => boolean;
}

/** Something to tell the person at this editor. */
export type CollaborationNotice =
  /** Someone else holds the block this session tried to select. */
  | { type: "selectionRefused"; blockId: string; holder: BlockLockHolder }
  /** A local change was refused and taken back. */
  | {
      type: "editRefused";
      code: CollaborationConflictCode;
      holder?: BlockLockHolder;
    }
  /** An undo or redo step no longer applies and was dropped. */
  | { type: "undoSkipped"; code: CollaborationConflictCode };

/** A re-sync another session caused, as the backend announced it. */
export interface CollaborationRemoteResync {
  /** The revision the re-sync brings the template to. */
  revision: number;
  actor: CollaborationActor;
}

/** How {@link UseCollaborationReturn.applyOperations} sends a batch. */
export interface CollaborationApplyOptions {
  /** Sent as the batch's `origin` when an AI turn produced it; absent for the session's own edits. */
  origin?: "ai";
  /**
   * The AI turn the batch belongs to; absent for the session's own edits.
   * Batches of one defined turn share the newest undo step.
   */
  turn?: string;
}

/** What {@link UseCollaborationReturn.applyOperations} answers. */
export type CollaborationApplyResult =
  | { applied: true; inverse: Operation[] }
  | { applied: false; error: OperationError };

export interface UseCollaborationOptions {
  provider: CollaborationProvider;
  /**
   * Fetch a template when the backend says to re-sync: the templates
   * provider's `load`. Its `revision` says which revision `content` is at.
   */
  loadTemplate: (templateId: string) => Promise<Template>;
  /** This editor instance's session id. A new UUID when omitted. */
  sessionId?: string;
  /** How many undo steps to keep. */
  maxUndo?: number;
  /** A batch from another session was applied. */
  onRemoteChange?: (change: CollaborationRemoteChange) => void;
  /**
   * Another session re-synced the template — a `setContent`, a restore, a
   * batch too large to broadcast — and the backend said who. Called for a
   * revision this session doesn't have yet, before it catches up; the
   * catch-up's batches still reach `onRemoteChange`. The editor names an
   * agent's re-sync with it.
   */
  onRemoteResync?: (resync: CollaborationRemoteResync) => void;
  /**
   * Rewrite another session's batch just before it is applied, given the
   * content it applies to. Called for live batches and catch-up batches
   * alike, never for this session's own. The editor uses it to turn merge-tag
   * tokens into tags, as it does for loaded content. `onRemoteChange` still
   * receives the batch as the backend sent it.
   */
  normalizeRemoteOperations?: (
    ops: readonly Operation[],
    content: TemplateContent,
    schemaVersion: number,
  ) => Operation[];
  onNotice?: (notice: CollaborationNotice) => void;
  onError?: (error: Error) => void;
  /**
   * Rewrite loaded content that was just migrated to the current
   * `schemaVersion`, after the migration. Not called for content that was
   * already current. The editor normalizes merge tags here in fields whose
   * meaning a migration changed, such as table cells before 1.0, which can't
   * be read as markup until they are migrated.
   */
  normalizeMigrated?: (content: TemplateContent) => TemplateContent;
}

export interface UseCollaborationReturn {
  readonly sessionId: string;
  /** Everyone with the template open, this session included; empty without presence. */
  members: Readonly<Ref<readonly CollaborationMember[]>>;
  /** Blocks other sessions hold, keyed by `${blockId}\u0000${locale ?? ""}`. */
  locks: Readonly<Ref<ReadonlyMap<string, BlockLock>>>;
  locksOf: (blockId: string) => BlockLock[];
  /** The selected language for lock requests; `null` is the default view. */
  lockLocale: Readonly<Ref<string | null>>;
  setLockLocale: (locale: string | null) => void;
  /** `null` before a realtime join, and for a backend without realtime. */
  connection: Readonly<Ref<CollaborationConnectionState | null>>;
  /** The last revision this session confirmed. */
  revision: Readonly<Ref<number>>;
  canUndo: ComputedRef<boolean>;
  canRedo: ComputedRef<boolean>;
  /** Wire the controller to the editor. Call once, inside the editor's setup scope. */
  attach: (editor: CollaborationEditor) => void;
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;
  /** Turn edits not sent yet into a batch now. */
  flush: () => void;
  /** Resolves once every batch is confirmed; rejects when one fails in transit. */
  settle: () => Promise<void>;
  /** Stop reading the canvas (a version preview is on it). Batches keep arriving. */
  suspend: () => void;
  /** Put the current state back on the canvas and read it again. */
  resume: () => void;
  /** Fetch what this session missed, or reload when the backend says to. */
  catchUp: () => Promise<void>;
  /** Whether the block exists in the content the backend confirmed. */
  hasConfirmedBlock: (blockId: string) => boolean;
  /**
   * Apply an explicit batch as this session's edit, checking its locks first.
   * Own edits have a separate undo step and wire origin `edit`. AI batches carry
   * origin `ai` and share an undo step within a defined turn. A local refusal
   * changes nothing and sends nothing.
   */
  applyOperations: (
    ops: Operation[],
    options: CollaborationApplyOptions,
  ) => CollaborationApplyResult;
  destroy: () => void;
}

interface HistoryEntry {
  ops: Operation[];
  /** The AI turn whose batches this step undoes, if it is one. */
  turn?: string;
  /**
   * The view `ops` apply to, kept when they restore a `setContent` snapshot.
   * A snapshot can't expect what it overwrites, so the step is refused once
   * the view differs: another session's batch landed in between.
   */
  view?: TemplateContent;
}

/** `entry` guarded for `view` when it restores a snapshot. */
function guarded(entry: HistoryEntry, view: TemplateContent): HistoryEntry {
  if (entry.ops.some((op) => op.op === "setContent")) entry.view = view;
  else delete entry.view;
  return entry;
}

interface PendingBatch {
  batchId: string;
  ops: Operation[];
  /** `migration`: the one `setContent` that stores a migrated document. */
  origin: BatchOrigin;
  /** The stack entry this batch pushed, taken back if the backend refuses it. */
  entry: HistoryEntry | null;
  /** Chunks from the same enqueue call share refusal cleanup. */
  group: { dropped: boolean };
  sent: boolean;
  /** Goes out although `join` hasn't settled (`sendEditsEarly`). */
  early?: boolean;
  /** Set once the backend confirms it. */
  revision: number | null;
  /**
   * The revision of the first attempt, sent again on every retry: a retry
   * must not claim a base it wasn't built on, or a snapshot passes the
   * backend's rule over a batch that landed during the delay.
   */
  baseRevision?: number;
  /**
   * The view a batch holding a `setContent` was built on. Replayed over any
   * other view, the snapshot would overwrite a batch it never saw, so it is
   * dropped instead; the backend refuses it for the same reason.
   */
  base?: TemplateContent;
}

/** The abort reason of a join a newer join for the same session replaced. */
const SUPERSEDED = new Error("[Templatical] A newer join replaced this one.");

interface Session {
  templateId: string;
  confirmed: TemplateContent;
  revision: number;
  pending: PendingBatch[];
  /** `confirmed` plus every pending batch that still applies on it. */
  view: TemplateContent;
  /** Batches that arrived ahead of a gap, by revision. */
  remote: Map<number, RevisionedBatch>;
  own: Map<number, PendingBatch>;
  inFlight: PendingBatch | null;
  gapTimer: ReturnType<typeof setTimeout> | null;
  catchingUp: Promise<void> | null;
  leave: (() => void) | null;
  /** Every `leave` already called, so none runs twice. */
  left: Set<() => void>;
  /**
   * One per `join` call still unanswered. Retiring the session aborts them,
   * and a newer join aborts the older ones with `SUPERSEDED`.
   */
  joins: Set<AbortController>;
  /**
   * Whether batches may go out: from when the first `join` settles. A provider
   * learns the session id from `join`, and a backend may register the session
   * there, so no batch and no lock request goes out before. Closing early is
   * the exception (`sendEditsEarly`), for edits alone.
   */
  sending: boolean;
  /** Resolves when the first `join` settles, or the session is retired. */
  joined: Promise<void>;
  markJoined: () => void;
  retired: boolean;
  /** True while a reload runs: a drift found then is reported, not retried. */
  recovering: boolean;
  undo: HistoryEntry[];
  redo: HistoryEntry[];
  waiters: { resolve: () => void; reject: (error: Error) => void }[];
  /**
   * The backend refused this session's migration for a reason a retry won't
   * change (a lock). Later re-syncs leave it to the next session instead of
   * sending the same snapshot again.
   */
  migrationStopped?: boolean;
}

function refusalCode(error: unknown): CollaborationConflictCode | null {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && REFUSAL_CODES.has(code)
    ? (code as CollaborationConflictCode)
    : null;
}

function refusalHolder(error: unknown): BlockLockHolder | undefined {
  const holder = (error as { holder?: unknown } | null)?.holder;
  return typeof holder === "object" &&
    holder !== null &&
    typeof (holder as BlockLockHolder).sessionId === "string"
    ? (holder as BlockLockHolder)
    : undefined;
}

/** Network failures, 5xx, 408 and 429 are worth retrying; other 4xx aren't. */
function isTransient(error: unknown): boolean {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  if (typeof status !== "number") return true;
  return status >= 500 || status === 408 || status === 429;
}

function containsBlock(blocks: Block[], blockId: string): boolean {
  return blocks.some((block) => {
    if (block.id === blockId) return true;
    const children = (block as { children?: unknown }).children;
    return (
      (block.type === "wrapper" &&
        Array.isArray(children) &&
        containsBlock(children as Block[], blockId)) ||
      (block.type === "section" &&
        Array.isArray(children) &&
        (children as Block[][]).some(
          (column) => Array.isArray(column) && containsBlock(column, blockId),
        ))
    );
  });
}

/** Typing into one block, or one settings change: worth batching up. */
function isCoalescible(ops: readonly Operation[]): boolean {
  if (ops.length === 1 && ops[0].op === "updateSettings") return true;
  const first = ops[0];
  return (
    (first.op === "updateBlock" &&
      ops.every(
        (op) => op.op === "updateBlock" && op.blockId === first.blockId,
      )) ||
    (first.op === "updateBlockLocale" &&
      ops.every(
        (op) =>
          op.op === "updateBlockLocale" &&
          op.blockId === first.blockId &&
          op.locale === first.locale,
      ))
  );
}

/**
 * A remote batch without its preconditions. The backend checked them against
 * its own copy before it accepted the batch. This copy can differ from that one
 * in merge-tag markup alone — tokens are normalized into tags on load and on
 * arrival — and an `expect` compares content exactly, so checking it here
 * refuses a batch the backend applied and reloads the template. Structural
 * checks still run, and still catch a copy that really drifted.
 */
function withoutPreconditions(ops: readonly Operation[]): Operation[] {
  return ops.map((op) => {
    if (!("expect" in op)) return op;
    const { expect: _expect, ...rest } = op;
    return rest as Operation;
  });
}

/**
 * Real-time collaboration over a {@link CollaborationProvider}.
 *
 * The controller keeps the content the backend confirmed at revision R, plus
 * this session's pending batches; the canvas shows the confirmed content with
 * the pending batches applied. Local changes are captured by diffing the
 * canvas against that view: structural changes, selection changes and blur
 * send at once, typing into one block after a short pause. One batch is in
 * flight at a time. Batches from other sessions apply strictly by revision,
 * with this session's pending batches replayed on top; a gap that isn't
 * filled within a second, a re-sync, a reconnect and a refusal all fetch what
 * was missed.
 *
 * Selecting a block takes its lock (when the backend has locks), renewed
 * while selected and released on deselect, template switch and page hide.
 * Undo and redo send inverse batches guarded by preconditions; one that no
 * longer applies is dropped with a notice. Changes from others never enter the
 * stacks.
 */
export function useCollaboration(
  options: UseCollaborationOptions,
): UseCollaborationReturn {
  const { provider } = options;
  const sessionId = options.sessionId ?? crypto.randomUUID();
  const maxUndo = options.maxUndo ?? DEFAULT_MAX_UNDO;
  // `locks: false` is the only way to turn block locking off; any other shape
  // without the three methods throws here.
  assertCollaborationLocks(provider);
  const lockMethods = provider.locks || null;
  const locking = lockMethods !== null;

  const members = shallowRef<readonly CollaborationMember[]>([]);
  const locks = shallowRef<ReadonlyMap<string, BlockLock>>(new Map());
  const provisionalLocks = new WeakSet<BlockLock>();
  const liveLockVersions = new WeakMap<BlockLock, number>();
  let liveLockVersion = 0;
  const lockLocale = ref<string | null>(null);
  const connection = ref<CollaborationConnectionState | null>(null);
  const revision = ref(0);
  const historyVersion = ref(0);

  let editor: CollaborationEditor | null = null;
  let active: Session | null = null;
  let suspended = false;
  let writing = false;
  /** True while `rebuild` replays: `pump` holds batches until it ends. */
  let rebuilding = false;
  let captureQueued = false;
  let typingTimer: ReturnType<typeof setTimeout> | null = null;
  let typingSince = 0;
  let destroyed = false;
  /** The watchers `attach` set up; `destroy` stops them, scope or not. */
  const stopWatching: (() => void)[] = [];

  // Locks: `wanted` follows the selection, `held` is what the backend granted.
  let wanted: {
    templateId: string;
    blockId: string;
    locale: string | null;
  } | null = null;
  let held: {
    templateId: string;
    blockId: string;
    locale: string | null;
  } | null = null;
  let lockQueue: Promise<void> = Promise.resolve();
  let renewTimer: ReturnType<typeof setInterval> | null = null;

  const canUndo = computed(() => {
    void historyVersion.value;
    return (active?.undo.length ?? 0) > 0;
  });
  const canRedo = computed(() => {
    void historyVersion.value;
    return (active?.redo.length ?? 0) > 0;
  });

  function reportError(error: unknown): void {
    options.onError?.(
      error instanceof Error ? error : new Error(String(error)),
    );
  }

  function notify(
    notice: CollaborationNotice,
    session: Session | null = active,
  ): void {
    if (session !== active || destroyed) return;
    options.onNotice?.(notice);
  }

  function lockContext(): OperationContext {
    return {
      locks: [...locks.value.values()].map((lock) => ({
        blockId: lock.blockId,
        sessionId: lock.holder.sessionId,
        locale: lock.locale,
      })),
      session: sessionId,
    };
  }

  function bumpHistory(): void {
    historyVersion.value++;
  }

  function pushCapped(stack: HistoryEntry[], entry: HistoryEntry): void {
    stack.push(entry);
    if (stack.length > maxUndo) stack.splice(0, stack.length - maxUndo);
  }

  // --- The canvas ----------------------------------------------------------

  /** Put `view` on the canvas, changing only what differs from it. */
  function renderView(view: TemplateContent): void {
    if (!editor || suspended) return;
    writing = true;
    try {
      const live = editor.content.value;
      const ops = diffContent(live, view);
      if (ops.length > 0) {
        try {
          applyOperationsInPlace(live, ops);
        } catch {
          editor.setContent(safeClone(view), { markDirty: false });
        }
      }
      if (!deepEqual(editor.content.value, view)) {
        editor.setContent(safeClone(view), { markDirty: false });
      }
    } finally {
      writing = false;
    }
    const selected = editor.state.selectedBlockId;
    if (selected && !containsBlock(view.blocks, selected)) {
      editor.selectBlock(null);
    }
  }

  // --- Local changes -------------------------------------------------------

  function scheduleCapture(): void {
    if (writing || captureQueued) return;
    captureQueued = true;
    queueMicrotask(() => {
      captureQueued = false;
      capture(false);
    });
  }

  function clearTypingTimer(): void {
    if (typingTimer) {
      clearTimeout(typingTimer);
      typingTimer = null;
    }
  }

  /** Whether the canvas may hold content the user didn't edit right now. */
  function isReplacing(target: CollaborationEditor): boolean {
    return target.isReplacing?.value ?? target.state.isLoading;
  }

  /**
   * Diff the canvas against the view and send what changed. `beforeReplace` is
   * for the moment a replacement starts: the canvas still shows this template,
   * and its unsent typing must go before the content is replaced.
   */
  function capture(force: boolean, beforeReplace = false): void {
    const session = active;
    if (!editor || !session || suspended || writing) return;
    if (isReplacing(editor) && !beforeReplace) return;
    if (editor.state.template?.id !== session.templateId) return;
    const ops = diffContent(session.view, editor.content.value);
    if (ops.length === 0) {
      clearTypingTimer();
      return;
    }
    if (!force && isCoalescible(ops)) {
      const now = Date.now();
      if (typingTimer === null) typingSince = now;
      if (now - typingSince < COLLABORATION_TYPING_MAX_WAIT_MS) {
        if (typingTimer) clearTimeout(typingTimer);
        typingTimer = setTimeout(() => {
          typingTimer = null;
          capture(true);
        }, COLLABORATION_TYPING_DEBOUNCE_MS);
        return;
      }
    }
    clearTypingTimer();
    commit(session, ops);
  }

  function flush(): void {
    capture(true);
  }

  /**
   * `recorded` is false for a change whose undo steps the session already has.
   */
  function commit(
    session: Session,
    proposed: Operation[],
    recorded = true,
  ): void {
    let ops = proposed;
    let next: TemplateContent;
    try {
      next = applyOperations(session.view, ops, lockContext());
    } catch (error) {
      if (!(error instanceof OperationError)) throw error;
      // Refused here, before any request: take the change back.
      renderView(session.view);
      const holder =
        error.blockId === undefined
          ? undefined
          : locksOf(error.blockId).find((lock) => {
              const op = proposed[error.opIndex];
              return (
                op.op !== "updateBlockLocale" ||
                lock.locale == null ||
                lock.locale === op.locale
              );
            })?.holder;
      notify({
        type: "editRefused",
        code: error.code,
        ...(holder ? { holder } : {}),
      });
      if (error.code === "invalid_operation") reportError(error);
      return;
    }
    const live = editor!.content.value;
    if (!deepEqual(next, live)) {
      // Content that isn't well formed can defeat the diff. Send it whole
      // rather than drift from it.
      reportError(
        new Error(
          "[Templatical] Collaboration: a change couldn't be expressed as block operations, so the whole content was sent.",
        ),
      );
      ops = [{ op: "setContent", content: safeClone(live) }];
      try {
        next = applyOperations(session.view, ops, lockContext());
      } catch (error) {
        if (!(error instanceof OperationError)) throw error;
        renderView(session.view);
        notify({ type: "editRefused", code: error.code });
        return;
      }
    }
    let entry: HistoryEntry | null = null;
    if (recorded) {
      entry = guarded({ ops: invertOperations(session.view, ops) }, next);
      pushCapped(session.undo, entry);
      session.redo = [];
      bumpHistory();
    }
    const base = session.view;
    session.view = next;
    enqueue(session, ops, "edit", entry, base);
  }

  /** Queue `ops`, built on `base`, as one or more batches and send them. */
  function enqueue(
    session: Session,
    ops: Operation[],
    origin: PendingBatch["origin"],
    entry: HistoryEntry | null,
    base: TemplateContent,
  ): void {
    const group = { dropped: false };
    let offset = 0;
    let chunkBase: TemplateContent | null = base;
    do {
      const chunk = ops.slice(offset, offset + MAX_BATCH_OPS);
      session.pending.push({
        batchId: crypto.randomUUID(),
        ops: chunk,
        origin,
        entry,
        group,
        sent: false,
        revision: null,
        ...(chunkBase && chunk.some((op) => op.op === "setContent")
          ? { base: chunkBase }
          : {}),
      });
      offset += MAX_BATCH_OPS;
      // A later chunk with a snapshot is built on this one's result.
      if (chunkBase && ops.slice(offset).some((op) => op.op === "setContent")) {
        try {
          chunkBase = applyOperations(chunkBase, chunk);
        } catch {
          chunkBase = null;
        }
      }
    } while (offset < ops.length);
    pump(session);
  }

  // --- Sending ---------------------------------------------------------------

  function pump(session: Session): void {
    // A batch captured mid-rebuild is checked by the replay before it goes.
    if (session.inFlight || rebuilding) return;
    const next = session.pending.find((batch) => !batch.sent);
    if (!next) {
      settleWaiters(session);
      return;
    }
    if (!session.sending && !next.early) return;
    next.sent = true;
    session.inFlight = next;
    send(session, next, 0);
  }

  /** The session's first `join` settled: batches and lock requests may go. */
  function release(session: Session): void {
    session.markJoined();
    // The host may close the editor from the `onError` a failed join reaches.
    if (session.sending || session.retired) return;
    session.sending = true;
    pump(session);
  }

  /**
   * The template closes or the page goes away before `join` settled: an unsent
   * edit goes out now, or it could be lost. The migration doesn't; the backend
   * migrates the document it applies the edit to, and without one the next
   * session sends it. An edit made later, on a restored page, waits again.
   */
  function sendEditsEarly(session: Session): void {
    if (session.sending) return;
    const edits = session.pending.filter(
      (batch) => batch.origin !== "migration",
    );
    if (edits.length === 0) return;
    for (const edit of edits) edit.early = true;
    session.pending = edits;
    session.migrationStopped = true;
    pump(session);
  }

  function send(session: Session, batch: PendingBatch, attempt: number): void {
    provider
      .submit(session.templateId, {
        batchId: batch.batchId,
        baseRevision: (batch.baseRevision ??= session.revision),
        schemaVersion: CURRENT_SCHEMA_VERSION,
        ops: batch.ops,
        origin: batch.origin,
      })
      .then(
        ({ revision: confirmedAt }) => {
          session.inFlight = null;
          confirmOwn(session, batch, confirmedAt);
          pump(session);
        },
        (error: unknown) => {
          if (refusalCode(error) !== null) {
            session.inFlight = null;
            refuse(session, batch, error);
            pump(session);
            return;
          }
          if (isTransient(error)) {
            // Same batch id, so a submit that did land applies once.
            rejectWaiters(session, error);
            const delay =
              RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
            setTimeout(() => {
              if (!destroyed) send(session, batch, attempt + 1);
            }, delay);
            return;
          }
          session.inFlight = null;
          reportError(error);
          refuse(session, batch, error);
          pump(session);
        },
      );
  }

  function confirmOwn(session: Session, batch: PendingBatch, at: number): void {
    if (batch.revision !== null) return;
    batch.revision = at;
    if (at <= session.revision) {
      // A catch-up or a reload already brought it in.
      dropPending(session, batch);
      rebuild(session);
      return;
    }
    session.own.set(at, batch);
    drain(session);
  }

  function dropPending(session: Session, batch: PendingBatch): void {
    session.pending = session.pending.filter((pending) => pending !== batch);
    settleWaiters(session);
  }

  function takeBackEntry(session: Session, batch: PendingBatch): void {
    if (!batch.entry) return;
    for (const stack of [session.undo, session.redo]) {
      const position = stack.indexOf(batch.entry);
      if (position !== -1) stack.splice(position, 1);
    }
    bumpHistory();
  }

  function dropRefusedGroup(session: Session, batch: PendingBatch): boolean {
    const firstRefusal = !batch.group.dropped;
    batch.group.dropped = true;
    // Confirmed chunks stay applied; sent chunks still await their outcome.
    // A split step is not atomic at the backend.
    session.pending = session.pending.filter(
      (pending) => pending.group !== batch.group || pending.sent,
    );
    if (firstRefusal) takeBackEntry(session, batch);
    settleWaiters(session);
    return firstRefusal;
  }

  function refuse(session: Session, batch: PendingBatch, error: unknown): void {
    dropPending(session, batch);
    // A refused migration needs no notice: `retryMigration` re-syncs, and the
    // re-sync sends it again if the backend still stores the old shape.
    if (dropRefusedGroup(session, batch) && batch.origin !== "migration") {
      const code = refusalCode(error) ?? "invalid_operation";
      if (batch.origin === "edit" || batch.origin === "ai") {
        const holder = refusalHolder(error);
        notify(
          { type: "editRefused", code, ...(holder ? { holder } : {}) },
          session,
        );
      } else {
        notify({ type: "undoSkipped", code }, session);
      }
    }
    rebuild(session);
    // Only a stale base is worth another try: a lock or a malformed refusal
    // would refuse the same snapshot again, so the migration waits for the
    // next session to open the template.
    if (batch.origin === "migration") {
      if (refusalCode(error) === "precondition_failed") {
        retryMigration(session);
        return;
      }
      session.migrationStopped = true;
    }
    if (session === active) void catchUp();
  }

  function settleWaiters(session: Session): void {
    if (session.pending.length > 0 || session.waiters.length === 0) return;
    for (const waiter of session.waiters.splice(0)) waiter.resolve();
  }

  function rejectWaiters(session: Session, error: unknown): void {
    const reason = error instanceof Error ? error : new Error(String(error));
    for (const waiter of session.waiters.splice(0)) waiter.reject(reason);
  }

  // --- Receiving -------------------------------------------------------------

  function receive(session: Session, batch: RevisionedBatch): void {
    if (batch.revision <= session.revision) return;
    if (batch.schemaVersion > CURRENT_SCHEMA_VERSION) {
      void reload(session);
      return;
    }
    const mine = session.pending.find(
      (pending) => pending.batchId === batch.batchId,
    );
    if (mine) {
      confirmOwn(session, mine, batch.revision);
      return;
    }
    session.remote.set(batch.revision, batch);
    drain(session);
  }

  /**
   * The ops another session's batch applies here: rewritten by
   * `normalizeRemoteOperations`, then without their preconditions. A
   * normalizer that throws is reported, and the batch applies as it came.
   */
  function arriving(session: Session, batch: RevisionedBatch): Operation[] {
    let ops: readonly Operation[] = batch.ops;
    if (options.normalizeRemoteOperations) {
      try {
        ops = options.normalizeRemoteOperations(
          batch.ops,
          session.confirmed,
          batch.schemaVersion,
        );
      } catch (error) {
        reportError(error);
      }
    }
    return withoutPreconditions(ops);
  }

  /** Apply whatever is next in revision order, own and remote alike. */
  function drain(session: Session): void {
    const applied: RevisionedBatch[] = [];
    let confirmedDroppedChunk = false;
    for (;;) {
      const at = session.revision + 1;
      const remote = session.remote.get(at);
      const own = session.own.get(at);
      if (!remote && !own) break;
      try {
        session.confirmed = applyOperations(
          session.confirmed,
          remote ? arriving(session, remote) : own!.ops,
          remote ? { schemaVersion: remote.schemaVersion } : {},
        );
      } catch {
        if (session.recovering) {
          // Even a fresh copy doesn't take the backend's next batch: stop
          // rather than reload in a loop.
          session.remote.clear();
          session.own.clear();
          reportError(
            new Error(
              "[Templatical] Collaboration: this editor can't follow the template's changes. Reload the page.",
            ),
          );
          return;
        }
        // This copy has drifted from the backend's: start over from it.
        void reload(session);
        return;
      }
      session.revision = at;
      if (remote) {
        session.remote.delete(at);
        applied.push(remote);
      } else {
        session.own.delete(at);
        if (own!.group.dropped) confirmedDroppedChunk = true;
        dropPending(session, own!);
      }
    }
    if (session === active) revision.value = session.revision;
    if (session.remote.size > 0 || session.own.size > 0) armGapTimer(session);
    else clearGapTimer(session);

    if (applied.length === 0 && !confirmedDroppedChunk) return;
    rebuild(session);
    if (session !== active) return;
    for (const batch of applied) {
      try {
        options.onRemoteChange?.({
          actor: batch.actor,
          ops: batch.ops,
          locale:
            batch.ops.find(
              (op) => op.op !== "setDefaultLocale" && "locale" in op,
            )?.locale ?? null,
        });
      } catch (error) {
        reportError(error);
      }
    }
  }

  /** Recompute the view from `confirmed`, replaying what is still pending. */
  function rebuild(session: Session): void {
    const outer = !rebuilding;
    rebuilding = true;
    try {
      replay(session);
    } finally {
      if (outer) rebuilding = false;
    }
    if (outer) pump(session);
  }

  /** `rebuild`'s work, with sending held until it ends. */
  function replay(session: Session): void {
    // Typing not sent yet becomes a batch first, so the canvas holds nothing
    // the replay below doesn't know about. It isn't sent yet: built on the
    // old view, it is checked like any other pending batch.
    if (session === active) flush();
    let view = session.confirmed;
    for (let index = 0; index < session.pending.length; index++) {
      const batch = session.pending[index];
      let code: CollaborationConflictCode;
      if (batch.base && !deepEqual(batch.base, view)) {
        // A snapshot over a base that moved would overwrite what moved it.
        code = "precondition_failed";
      } else {
        try {
          view = applyOperations(view, batch.ops);
          continue;
        } catch (error) {
          code =
            error instanceof OperationError ? error.code : "invalid_operation";
        }
      }
      if (batch.sent) {
        // The backend decides this one; it will almost certainly refuse it.
        continue;
      }
      if (batch.origin === "migration") {
        dropRefusedGroup(session, batch);
        retryMigration(session);
      } else if (dropRefusedGroup(session, batch)) {
        notify(
          batch.origin === "edit" || batch.origin === "ai"
            ? { type: "editRefused", code }
            : { type: "undoSkipped", code },
          session,
        );
      }
      // Earlier pending chunks of that group may already be in this view.
      view = session.confirmed;
      index = -1;
    }
    session.view = view;
    settleWaiters(session);
    if (session === active) renderView(view);
  }

  function armGapTimer(session: Session): void {
    if (session.gapTimer) return;
    session.gapTimer = setTimeout(() => {
      session.gapTimer = null;
      if (session === active) void catchUp();
    }, COLLABORATION_GAP_TIMEOUT_MS);
  }

  function clearGapTimer(session: Session): void {
    if (session.gapTimer) {
      clearTimeout(session.gapTimer);
      session.gapTimer = null;
    }
  }

  function catchUp(): Promise<void> {
    const session = active;
    if (!session) return Promise.resolve();
    if (session.catchingUp) return session.catchingUp;
    session.catchingUp = (async () => {
      try {
        const result = await provider.operationsAfter(
          session.templateId,
          session.revision,
        );
        if (session.retired) return;
        if ("resync" in result) {
          await reload(session);
          return;
        }
        for (const batch of result.batches) {
          if (batch.revision <= session.revision) continue;
          if (batch.schemaVersion > CURRENT_SCHEMA_VERSION) {
            await reload(session);
            break;
          }
          receive(session, batch);
        }
      } catch (error) {
        reportError(error);
      } finally {
        session.catchingUp = null;
      }
    })();
    return session.catchingUp;
  }

  async function reload(session: Session): Promise<void> {
    session.recovering = true;
    try {
      const template = await options.loadTemplate(session.templateId);
      if (session.retired) return;
      if (
        template.revision !== undefined &&
        template.revision < session.revision
      ) {
        // Batches arrived while the request was out; adopting this copy would
        // take them back. A store still at the old shape is migrated from the
        // view the session holds now.
        storeMigration(session, migrateTemplate(template.content).migrated);
        return;
      }
      adoptConfirmed(session, template);
    } catch (error) {
      reportError(error);
    } finally {
      session.recovering = false;
    }
  }

  /** The same baseline/replay rule serves a backend re-sync and an explicit same-id load. */
  function adoptConfirmed(
    session: Session,
    template: {
      revision?: number;
      content: TemplateContent | CollaborationTemplate["content"];
    },
  ): void {
    const at = template.revision ?? session.revision;
    // A re-sync's template comes straight from the store, and may predate
    // the current schemaVersion.
    const { content, migrated } = migrateTemplate(template.content);
    session.confirmed = safeClone(
      migrated && options.normalizeMigrated
        ? options.normalizeMigrated(content)
        : content,
    );
    session.revision = at;
    session.remote = new Map(
      [...session.remote].filter(([remoteAt]) => remoteAt > at),
    );
    for (const [ownAt, batch] of [...session.own]) {
      if (ownAt <= at) {
        session.own.delete(ownAt);
        dropPending(session, batch);
      }
    }
    if (session === active) revision.value = at;
    rebuild(session);
    drain(session);
    storeMigration(session, migrated);
  }

  /**
   * Send the content the session started from back to the backend when it was
   * migrated on load. The batch carries no history entry, so undo never
   * brings the old shape back, and it is built on the view like any snapshot:
   * if another batch lands first, the backend refuses it and the re-sync that
   * follows decides again.
   */
  /**
   * A migration batch that didn't land leaves the store at the old shape, and
   * a catch-up of plain batches never asks again. A re-sync reads the store:
   * `adoptConfirmed` sends the migration once more if it is still needed.
   */
  function retryMigration(session: Session): void {
    queueMicrotask(() => {
      if (session === active && !session.retired) void reload(session);
    });
  }

  function storeMigration(session: Session, migrated: boolean): void {
    // Both are asked, so the editor's flag is spent either way.
    const loaded = editor?.takeMigratedTemplate?.(session.templateId) ?? false;
    if ((!migrated && !loaded) || session.migrationStopped) return;
    enqueue(
      session,
      [{ op: "setContent", content: safeClone(session.view) }],
      "migration",
      null,
      session.view,
    );
  }

  // --- Sessions --------------------------------------------------------------

  function handlersFor(session: Session): CollaborationHandlers {
    const live = (): boolean => session === active && !session.retired;
    return {
      onBatch: (batch) => {
        if (live()) receive(session, batch);
      },
      onResync: ({ revision: at, actor }) => {
        if (!live() || at <= session.revision) return;
        if (actor) {
          try {
            options.onRemoteResync?.({ revision: at, actor });
          } catch (error) {
            reportError(error);
          }
        }
        void catchUp();
      },
      onLock: (lock) => {
        if (live()) setLock(lock);
      },
      onUnlock: ({ blockId, sessionId, locale }) => {
        if (live()) removeLock(blockId, sessionId, locale);
      },
      onMembers: (next) => {
        if (live()) setMembers(next);
      },
      onConnectionChange: (state) => {
        if (live()) changeConnection(session, state);
      },
    };
  }

  function join(session: Session, refresh: boolean): void {
    const locksAtJoin = liveLockVersion;
    // A newer join supersedes any still unanswered: its result is the one
    // the session keeps, so the older ones are aborted and discarded.
    for (const older of session.joins) older.abort(SUPERSEDED);
    session.joins.clear();
    const abort = new AbortController();
    session.joins.add(abort);
    const superseded = () => abort.signal.reason === SUPERSEDED;
    provider
      .join(
        session.templateId,
        { sessionId, signal: abort.signal },
        handlersFor(session),
      )
      .then(
        (joined) => {
          session.joins.delete(abort);
          // The template is closed: a late result, replaced or not, may
          // hold a subscription of its own, so leave it unless that `leave`
          // already ran.
          if (session.retired || session !== active) {
            leaveOnce(session, joined.leave);
            return;
          }
          // While the template is open, the newer join's subscription
          // replaces this one: a re-join may share it, so this result's
          // `leave` must not run.
          if (superseded()) return;
          session.leave = joined.leave;
          replaceLocks(joined.locks, !refresh, locksAtJoin);
          setMembers(joined.members);
          if (joined.members.length > 0) connection.value = "connected";
          if (joined.revision > session.revision) void catchUp();
          if (refresh) reconcileLock();
          release(session);
        },
        (error: unknown) => {
          session.joins.delete(abort);
          // A join the editor aborted (the template closed, or a newer join
          // replaced it) is no error.
          if (session.retired || superseded()) return;
          // Without a joined session there are no live events.
          if (session === active) connection.value = "offline";
          try {
            reportError(error);
          } finally {
            release(session);
          }
        },
      );
  }

  function start(
    template: CollaborationTemplate,
    history?: Pick<Session, "undo" | "redo">,
  ): void {
    const { content: current, migrated } = migrateTemplate(template.content);
    const content = safeClone(current);
    let markJoined!: () => void;
    const joined = new Promise<void>((resolve) => (markJoined = resolve));
    const session: Session = {
      templateId: template.id,
      confirmed: content,
      revision: template.revision ?? 0,
      pending: [],
      view: safeClone(content),
      remote: new Map(),
      own: new Map(),
      inFlight: null,
      gapTimer: null,
      catchingUp: null,
      leave: null,
      left: new Set(),
      joins: new Set(),
      sending: false,
      joined,
      markJoined,
      retired: false,
      recovering: false,
      undo: history?.undo ?? [],
      redo: history?.redo ?? [],
      waiters: [],
    };
    active = session;
    revision.value = session.revision;
    bumpHistory();
    join(session, false);
    // A canvas the host handed over at the old shape takes the migrated copy.
    if (migrated && session === active) renderView(session.view);
    storeMigration(session, migrated);
    if (editor?.state.selectedBlockId)
      onSelection(editor.state.selectedBlockId);
    scheduleCapture();
  }

  function retire(session: Session): void {
    session.retired = true;
    clearGapTimer(session);
    leaveSession(session);
    for (const join of session.joins) join.abort();
    session.joins.clear();
    rejectWaiters(session, new Error("[Templatical] The template was closed."));
    sendEditsEarly(session);
    // A lock request that still waits ends: `wanted` no longer names its block.
    wanted = null;
    session.markJoined();
  }

  function changeConnection(
    session: Session,
    state: CollaborationConnectionState,
  ): void {
    const previous = connection.value;
    connection.value = state;
    if (
      state === "connected" &&
      previous !== null &&
      previous !== "connected"
    ) {
      // Back after a drop: refresh locks and members, and fetch what was missed.
      join(session, true);
    }
  }

  function switchTo(
    template: CollaborationTemplate | null,
    history?: Pick<Session, "undo" | "redo">,
  ): void {
    if (active && active.templateId === template?.id) return;
    if (active) {
      clearTypingTimer();
      retire(active);
      active = null;
    }
    members.value = [];
    locks.value = new Map();
    connection.value = null;
    wanted = null;
    reconcileLock();
    bumpHistory();
    if (template) start(template, history);
  }

  // --- Locks -----------------------------------------------------------------

  function lockKey(blockId: string, locale?: string | null): string {
    return `${blockId}\u0000${locale ?? ""}`;
  }

  function lockConflicts(
    lock: BlockLock,
    blockId: string,
    locale?: string | null,
  ): boolean {
    return (
      lock.blockId === blockId &&
      (locale == null || lock.locale == null || lock.locale === locale)
    );
  }

  function locksOf(blockId: string): BlockLock[] {
    return [...locks.value.values()].filter((lock) => lock.blockId === blockId);
  }

  function setLockLocale(locale: string | null): void {
    if (locale === lockLocale.value) return;
    flush();
    lockLocale.value = locale;
    onSelection(editor?.state.selectedBlockId ?? null);
  }

  function setLock(lock: BlockLock, provisional = false): void {
    if (lock.holder.sessionId === sessionId) return;
    if (provisional) provisionalLocks.add(lock);
    else liveLockVersions.set(lock, ++liveLockVersion);
    const next = new Map(
      [...locks.value].filter(
        ([, existing]) => existing.holder.sessionId !== lock.holder.sessionId,
      ),
    );
    next.set(lockKey(lock.blockId, lock.locale), lock);
    locks.value = next;
    if (
      editor?.state.selectedBlockId === lock.blockId &&
      (lockLocale.value === null ||
        lock.locale == null ||
        lock.locale === lockLocale.value)
    ) {
      // Before the deselection, which flushes: the lock refuses typing not sent
      // yet, and that notice has to come last for a host showing only one.
      // The host's handler may throw, or select another block.
      try {
        notify({
          type: "selectionRefused",
          blockId: lock.blockId,
          holder: lock.holder,
        });
      } finally {
        if (editor.state.selectedBlockId === lock.blockId)
          editor.selectBlock(null);
      }
    }
  }

  function removeLock(
    blockId: string,
    holderSession: string,
    locale?: string | null,
  ): void {
    const key = lockKey(blockId, locale);
    const next = new Map(
      [...locks.value].filter(
        ([existingKey, lock]) =>
          lock.holder.sessionId !== holderSession ||
          (existingKey !== key &&
            !(lock.blockId === blockId && provisionalLocks.has(lock))),
      ),
    );
    if (next.size !== locks.value.size) locks.value = next;
  }

  function replaceLocks(
    list: readonly BlockLock[],
    merge: boolean,
    locksAtJoin: number,
  ): void {
    const next = new Map(
      [...locks.value].filter(
        ([, lock]) =>
          !provisionalLocks.has(lock) &&
          (merge || (liveLockVersions.get(lock) ?? 0) > locksAtJoin),
      ),
    );
    const live = [...next.values()];
    for (const lock of list) {
      if (lock.holder.sessionId === sessionId) continue;
      if (
        live.some(
          (existing) =>
            existing.holder.sessionId === lock.holder.sessionId ||
            lockConflicts(existing, lock.blockId, lock.locale),
        )
      )
        continue;
      for (const [key, existing] of next) {
        if (existing.holder.sessionId === lock.holder.sessionId)
          next.delete(key);
      }
      next.set(lockKey(lock.blockId, lock.locale), lock);
    }
    locks.value = next;
  }

  function setMembers(next: readonly CollaborationMember[]): void {
    const present = new Set(next.map((member) => member.sessionId));
    const departed = new Set(
      members.value
        .map((member) => member.sessionId)
        .filter((id) => !present.has(id)),
    );
    members.value = next;
    if (departed.size === 0) return;
    const remaining = new Map(
      [...locks.value].filter(
        ([, lock]) => !departed.has(lock.holder.sessionId),
      ),
    );
    if (remaining.size !== locks.value.size) locks.value = remaining;
  }

  function queueLock(task: () => Promise<void>): void {
    lockQueue = lockQueue.then(task).catch(reportError);
  }

  /** Move what the backend granted toward what is selected, one call at a time. */
  function reconcileLock(): void {
    if (!locking) return;
    queueLock(async () => {
      if (
        held &&
        (wanted === null ||
          held.templateId !== wanted.templateId ||
          held.locale !== wanted.locale)
      ) {
        // Acquiring another block on the same template releases this one on
        // the backend, so only release explicitly when nothing replaces it.
        const releasing = held;
        held = null;
        stopRenewing();
        await lockMethods!.release({ ...releasing });
      }
      const target = wanted;
      if (
        !target ||
        (held?.templateId === target.templateId &&
          held.blockId === target.blockId &&
          held.locale === target.locale)
      ) {
        return;
      }
      await active?.joined;
      // Another block, another template or none since: a later turn of the
      // queue asks for that.
      if (wanted !== target) return;
      try {
        // Each call gets its own copy: the provider owns its argument, and a
        // rewrite there must not change the target this session releases.
        const granted = await lockMethods!.acquire({ ...target });
        held = target;
        startRenewing();
        forgetLock(granted.blockId, granted.locale ?? null);
      } catch (error) {
        if (held?.templateId === target.templateId) {
          // Refused: the previous block is still this session's on the backend.
          const releasing = held;
          held = null;
          stopRenewing();
          await lockMethods!.release({ ...releasing }).catch(() => {});
        }
        if (wanted !== target) return;
        refuseSelection(target.blockId, error);
      }
    });
  }

  function forgetLock(blockId: string, locale: string | null): void {
    const next = new Map(
      [...locks.value].filter(
        ([, lock]) => !lockConflicts(lock, blockId, locale),
      ),
    );
    if (next.size !== locks.value.size) locks.value = next;
  }

  function refuseSelection(blockId: string, error: unknown): void {
    const code = refusalCode(error);
    if (code === "block_locked" || code === "block_missing") {
      wanted = null;
      const holder = refusalHolder(error);
      if (holder) {
        // A refusal names the holder, but does not tell us their lock's locale.
        setLock({ blockId, holder, expiresAt: "" }, true);
      } else if (editor?.state.selectedBlockId === blockId) {
        editor.selectBlock(null);
      }
      return;
    }
    // A failure in transit: keep the selection and try again shortly.
    reportError(error);
    setTimeout(() => {
      if (wanted?.blockId === blockId) reconcileLock();
    }, RETRY_DELAYS_MS[0]);
  }

  function startRenewing(): void {
    if (renewTimer) return;
    renewTimer = setInterval(() => {
      queueLock(async () => {
        const current = held;
        if (!current) return;
        try {
          await lockMethods!.renew({ ...current });
        } catch (error) {
          if (refusalCode(error) === "lock_lost") {
            held = null;
            stopRenewing();
            reconcileLock();
            return;
          }
          reportError(error);
        }
      });
    }, COLLABORATION_LOCK_RENEW_MS);
  }

  function stopRenewing(): void {
    if (renewTimer) {
      clearInterval(renewTimer);
      renewTimer = null;
    }
  }

  function onSelection(blockId: string | null): void {
    flush();
    if (!active) return;
    wanted = blockId
      ? { templateId: active.templateId, blockId, locale: lockLocale.value }
      : null;
    reconcileLock();
  }

  /** The page is going away: send what's typed, let go of the lock, leave. */
  function onPageHide(): void {
    flush();
    if (held && locking) {
      void lockMethods!.release({ ...held }).catch(() => {});
      held = null;
      stopRenewing();
    }
    if (active) {
      sendEditsEarly(active);
      leaveSession(active);
    }
  }

  /** Call the session's `leave`, at most once. */
  function leaveSession(session: Session): void {
    const leave = session.leave;
    session.leave = null;
    if (leave) leaveOnce(session, leave);
  }

  /** Call a `leave` unless it already ran for this session. */
  function leaveOnce(session: Session, leave: () => void): void {
    if (session.left.has(leave)) return;
    session.left.add(leave);
    leave();
  }

  // --- History ---------------------------------------------------------------

  function clearHistory(): void {
    if (!active) return;
    active.undo = [];
    active.redo = [];
    bumpHistory();
  }

  function step(direction: "undo" | "redo"): void {
    const session = active;
    if (!session || suspended) return;
    flush();
    const entry = (direction === "undo" ? session.undo : session.redo).pop();
    if (!entry) return;
    bumpHistory();
    if (entry.view && !deepEqual(entry.view, session.view)) {
      notify({ type: "undoSkipped", code: "precondition_failed" });
      return;
    }
    let next: TemplateContent;
    try {
      next = applyOperations(session.view, entry.ops, lockContext());
    } catch (error) {
      if (!(error instanceof OperationError)) throw error;
      notify({ type: "undoSkipped", code: error.code });
      return;
    }
    const counter = guarded(
      { ops: invertOperations(session.view, entry.ops) },
      next,
    );
    pushCapped(direction === "undo" ? session.redo : session.undo, counter);
    const base = session.view;
    session.view = next;
    renderView(next);
    editor?.markDirty();
    enqueue(session, entry.ops, direction, counter, base);
  }

  function applyFromTurn(
    ops: Operation[],
    options: CollaborationApplyOptions,
  ): CollaborationApplyResult {
    const session = active;
    if (!editor || !session || suspended) {
      return {
        applied: false,
        error: new OperationError(
          "invalid_operation",
          0,
          "No template is open for editing.",
        ),
      };
    }
    // Refusing an own edit must leave pending typing and its history untouched.
    if (options.origin === undefined) {
      try {
        applyOperations(editor.content.value, ops, lockContext());
      } catch (error) {
        if (error instanceof OperationError) return { applied: false, error };
        throw error;
      }
    }
    // Typing not sent yet becomes its own batch, and its own undo step, first.
    flush();
    let next: TemplateContent;
    let inverse: Operation[];
    try {
      next = applyOperations(session.view, ops, lockContext());
      inverse = invertOperations(session.view, ops);
    } catch (error) {
      if (error instanceof OperationError) return { applied: false, error };
      throw error;
    }
    const top = session.undo.at(-1);
    let entry: HistoryEntry;
    if (
      options.origin === "ai" &&
      options.turn !== undefined &&
      top &&
      top.turn === options.turn
    ) {
      // Undoing the turn undoes this batch first, then the earlier ones. A
      // snapshot guard another session's batch has already overtaken stays as
      // it is: re-guarding it on this batch's view would let Undo through.
      const overtaken =
        top.view !== undefined && !deepEqual(top.view, session.view);
      top.ops = [...inverse, ...top.ops];
      entry = overtaken ? top : guarded(top, next);
    } else {
      entry = guarded(
        {
          ops: inverse,
          ...(options.origin === "ai" && options.turn !== undefined
            ? { turn: options.turn }
            : {}),
        },
        next,
      );
      pushCapped(session.undo, entry);
    }
    session.redo = [];
    bumpHistory();
    const base = session.view;
    session.view = next;
    renderView(next);
    editor.markDirty();
    // Like an edit, a batch the backend refuses takes its undo entry back.
    // If it joined a turn, that turn's whole local undo entry goes.
    enqueue(session, ops, options.origin ?? "edit", entry, base);
    return { applied: true, inverse };
  }

  // --- Public surface --------------------------------------------------------

  function attach(target: CollaborationEditor): void {
    editor = target;
    let replacementAtLastCommit = target.contentReplaced?.value ?? 0;
    // A snapshot cannot distinguish which sibling was dragged in an adjacent
    // swap. Capture the explicit move before the queued snapshot diff can pick
    // its neighbour and conflict with that neighbour's lock instead.
    const structural = target as CollaborationEditor &
      Partial<Pick<UseEditorReturn, "moveBlock" | "findBlockLocation">>;
    if (structural.moveBlock && structural.findBlockLocation) {
      const original = structural.moveBlock;
      const move: UseEditorReturn["moveBlock"] = (...args) => {
        const session = active;
        const capturing =
          session &&
          !suspended &&
          !writing &&
          !isReplacing(target) &&
          target.state.template?.id === session.templateId;
        if (capturing) capture(true);
        original(...args);
        if (!capturing || deepEqual(session.view, target.content.value)) return;
        const location = structural.findBlockLocation!(args[0]);
        if (!location) return;
        const parent = location.parent;
        const section = parent
          ? target.content.value.blocks.find(
              (block) => block.id === parent.sectionId,
            )
          : undefined;
        const list =
          parent && section?.type === "section"
            ? section.children[parent.column]
            : target.content.value.blocks;
        commit(session, [
          {
            op: "moveBlock",
            blockId: args[0],
            parent,
            after: list[location.index - 1]?.id ?? null,
          },
        ]);
      };
      structural.moveBlock = move;
      stopWatching.push(() => {
        if (structural.moveBlock === move) structural.moveBlock = original;
      });
    }
    stopWatching.push(
      watch(
        () => target.state.template,
        (template) => {
          // create/load commit through loadVersion after all of their state is set.
          if (
            !target.loadVersion ||
            !target.contentReplaced ||
            !target.state.isLoading
          )
            switchTo(template);
        },
        {
          immediate: true,
        },
      ),
      watch(() => target.content.value, scheduleCapture, { deep: true }),
      watch(() => target.state.selectedBlockId, onSelection),
      watch(
        () => target.state.isLoading,
        (loading) => (loading ? capture(true, true) : scheduleCapture()),
      ),
    );
    if (target.isReplacing) {
      stopWatching.push(
        watch(target.isReplacing, (replacing) =>
          replacing ? capture(true, true) : scheduleCapture(),
        ),
      );
    }
    const replacement = target.contentReplaced;
    const committed = target.loadVersion;
    if (replacement && committed) {
      stopWatching.push(
        watch(replacement, clearHistory),
        watch(committed, () => {
          const replaced = replacement.value !== replacementAtLastCommit;
          replacementAtLastCommit = replacement.value;
          const template = target.state.template;
          if (active?.templateId === template?.id) {
            if (replaced && active && template) {
              if ((template.revision ?? active.revision) < active.revision) {
                // As in `reload`: batches arrived while the request was out,
                // and adopting this answer would take them back. The load has
                // put it on the canvas, so the session's view goes back there.
                renderView(active.view);
                storeMigration(active, false);
              } else adoptConfirmed(active, template);
            }
            return;
          }
          // A contentless create copies the current document and its valid steps.
          const history =
            !replaced && active && template
              ? { undo: active.undo, redo: active.redo }
              : undefined;
          switchTo(template, history);
          // The provider stored what was open when the create started. Edits
          // made since came along on the canvas, and so did their undo steps.
          if (history && target.isReplacing && active && !suspended) {
            const ops = diffContent(active.view, target.content.value);
            if (ops.length > 0) commit(active, ops, false);
          }
        }),
      );
    }
    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", onPageHide);
      window.addEventListener("blur", flush);
    }
    if (getCurrentScope()) onScopeDispose(destroy);
  }

  function settle(): Promise<void> {
    flush();
    const session = active;
    if (!session || session.pending.length === 0) return Promise.resolve();
    return new Promise((resolve, reject) =>
      session.waiters.push({ resolve, reject }),
    );
  }

  function suspend(): void {
    flush();
    suspended = true;
  }

  function resume(): void {
    suspended = false;
    if (active) renderView(active.view);
  }

  function destroy(): void {
    if (destroyed) return;
    flush();
    for (const stop of stopWatching.splice(0)) stop();
    clearTypingTimer();
    onPageHide();
    destroyed = true;
    if (active) retire(active);
    active = null;
    stopRenewing();
    if (typeof window !== "undefined") {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("blur", flush);
    }
  }

  return {
    sessionId,
    members,
    locks,
    locksOf,
    lockLocale,
    setLockLocale,
    connection,
    revision,
    canUndo,
    canRedo,
    attach,
    undo: () => step("undo"),
    redo: () => step("redo"),
    clearHistory,
    flush,
    settle,
    suspend,
    resume,
    catchUp,
    hasConfirmedBlock: (blockId) =>
      active ? containsBlock(active.confirmed.blocks, blockId) : false,
    applyOperations: applyFromTurn,
    destroy,
  };
}
