import {
  CollaborationConflict,
  type BlockLock,
  type CollaborationHandlers,
  type CollaborationMember,
  type CollaborationProvider,
  type EditorUser,
  type OperationsAfterResult,
  type Template,
  type TemplateContent,
  type TemplatesProvider,
} from "@templatical/types";
import type { Refusal, ServerEvent, SessionIdentity } from "./server";
import type { WorkerRequest } from "./shared.worker";

/** How often a joined tab tells the worker it is still there. */
const HEARTBEAT_MS = 5_000;

export interface SharedCollaboration {
  templates: TemplatesProvider;
  collaboration: CollaborationProvider;
}

type Answer =
  | { id: number; result: unknown }
  | { id: number; error: Partial<Refusal> & { message: string } }
  | { sessionId: string; event: ServerEvent };

/**
 * The tab's side of the playground's shared backend: a templates provider and
 * a collaboration provider that talk to `shared.worker.ts`. Every tab that
 * opens the scene joins the same template there.
 */
export function createSharedCollaboration(options: {
  user: EditorUser | null;
  seed: () => TemplateContent;
}): SharedCollaboration {
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >();
  const handlers = new Map<string, CollaborationHandlers>();
  let port: MessagePort | null = null;
  let nextId = 1;
  let joined: { templateId: string; sessionId: string } | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  /**
   * The worker starts on the first request, not here: building the scene's
   * config (which the playground's unit tests do in Node) starts nothing.
   */
  function connect(): MessagePort {
    if (port) return port;
    if (typeof SharedWorker === "undefined") {
      throw new Error(
        "This setup runs its backend in a SharedWorker, which this browser doesn't support.",
      );
    }
    const worker = new SharedWorker(
      new URL("./shared.worker.ts", import.meta.url),
      { type: "module", name: "templatical-collaboration" },
    );
    // A worker whose module fails to load never answers: fail what is
    // waiting, and let the next request start a fresh worker.
    worker.onerror = () => {
      port = null;
      const failure = new Error(
        "The playground's collaboration backend (a SharedWorker) failed to start.",
      );
      for (const request of pending.values()) request.reject(failure);
      pending.clear();
    };
    port = worker.port;
    port.onmessage = (message: MessageEvent<Answer>) => {
      const answer = message.data;
      if ("event" in answer) {
        dispatch(answer.sessionId, answer.event);
        return;
      }
      const request = pending.get(answer.id);
      if (!request) return;
      pending.delete(answer.id);
      if ("error" in answer) request.reject(toError(answer.error));
      else request.resolve(answer.result);
    };
    port.start();
    window.addEventListener("pagehide", leave);
    return port;
  }

  function call<T>(
    method: WorkerRequest["method"],
    ...args: WorkerRequest["args"]
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const target = connect();
      const id = nextId++;
      pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
      target.postMessage({ id, method, args });
    });
  }

  /** A refusal as the editor reads it: `code`, `holder` and `holders`. */
  function toError(error: Partial<Refusal> & { message: string }): Error {
    if (!error.code) return new Error(error.message);
    return new CollaborationConflict(error.message, {
      code: error.code,
      ...(error.status !== undefined ? { statusCode: error.status } : {}),
      ...(error.opIndex !== undefined ? { opIndex: error.opIndex } : {}),
      ...(error.holder ? { holder: error.holder } : {}),
      ...(error.holders ? { holders: error.holders } : {}),
    });
  }

  function dispatch(sessionId: string, event: ServerEvent): void {
    const handler = handlers.get(sessionId);
    if (!handler) return;
    switch (event.type) {
      case "batch":
        return handler.onBatch(event.batch);
      case "resync":
        return handler.onResync({
          revision: event.revision,
          actor: event.actor,
        });
      case "lock":
        return handler.onLock(event.lock);
      case "unlock":
        return handler.onUnlock({
          blockId: event.blockId,
          sessionId: event.sessionId,
          locale: event.locale,
        });
      case "members":
        return handler.onMembers(event.members);
    }
  }

  function identity(sessionId: string): SessionIdentity {
    return {
      sessionId,
      user: options.user
        ? { id: options.user.id, name: options.user.name }
        : null,
    };
  }

  /** The joined session: every request after `join` acts as it. */
  function me(): SessionIdentity {
    if (!joined) throw new Error("[playground] Join a template first.");
    return identity(joined.sessionId);
  }

  function leave(): void {
    if (!joined) return;
    void call("leave", joined.templateId, joined.sessionId);
    handlers.delete(joined.sessionId);
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = null;
    joined = null;
  }

  /**
   * A heartbeat the server no longer recognises means the session lapsed and
   * missed broadcasts: join again, then hand the editor the current members,
   * locks and revision so it catches up.
   */
  async function beat(current: {
    templateId: string;
    sessionId: string;
  }): Promise<void> {
    let alive: boolean;
    try {
      alive = await call<boolean>(
        "heartbeat",
        current.templateId,
        current.sessionId,
      );
    } catch {
      return;
    }
    if (alive || joined !== current) return;
    const result = await call<{
      revision: number;
      locks: BlockLock[];
      members: CollaborationMember[];
    }>("join", current.templateId, identity(current.sessionId)).catch(
      () => null,
    );
    const handler = handlers.get(current.sessionId);
    if (!result || !handler || joined !== current) return;
    handler.onMembers(result.members);
    for (const lock of result.locks) handler.onLock(lock);
    handler.onResync({ revision: result.revision });
  }

  const collaboration: CollaborationProvider = {
    async join(templateId, session, sessionHandlers) {
      if (
        joined &&
        (joined.templateId !== templateId ||
          joined.sessionId !== session.sessionId)
      ) {
        leave();
      }
      const current = { templateId, sessionId: session.sessionId };
      joined = current;
      handlers.set(session.sessionId, sessionHandlers);
      const result = await call<{
        revision: number;
        locks: BlockLock[];
        members: CollaborationMember[];
      }>("join", templateId, identity(session.sessionId));
      heartbeat ??= setInterval(() => {
        if (joined) void beat(joined);
      }, HEARTBEAT_MS);
      return {
        ...result,
        leave: () => {
          // A later join replaced this one: there is nothing of it to leave.
          if (joined === current) leave();
        },
      };
    },
    // Async, so a request made before `join` rejects rather than throws.
    submit: async (templateId, batch) =>
      call("submit", templateId, me(), batch),
    operationsAfter: async (templateId, revision) =>
      call<OperationsAfterResult>("operationsAfter", templateId, revision),
    locks: {
      acquire: async ({ templateId, blockId, locale }) =>
        call("acquireLock", templateId, me(), blockId, locale ?? null),
      renew: async ({ templateId, blockId, locale }) =>
        call("renewLock", templateId, me(), blockId, locale ?? null),
      release: async ({ templateId, blockId, locale }) =>
        call("releaseLock", templateId, me(), blockId, locale ?? null),
    },
  };

  const templates: TemplatesProvider = {
    load: (id) => call<Template>("load", id, options.seed()),
    create: false,
    // Content arrives as operations; a save only renames.
    save: (id, patch) => call<Template>("rename", id, patch.name),
  };

  return { templates, collaboration };
}
