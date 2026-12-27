import { afterEach, expect, it, vi } from "vitest";
import type {
  CollaborationHandlers,
  CollaborationLocks,
  CollaborationProvider,
  TemplateContent,
} from "@templatical/types";
import {
  createDefaultTemplateContent,
  CURRENT_SCHEMA_VERSION,
} from "@templatical/types";
import { createSharedCollaboration } from "../src/host/collaboration/client";

/** The playground's backend always has block locks. */
function locksOf(provider: CollaborationProvider): CollaborationLocks {
  if (!provider.locks) throw new Error("expected block locks");
  return provider.locks;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("carries locale locks through the client, worker and server, including unlock events", async () => {
  vi.useFakeTimers();
  const workerScope = { onconnect: (_event: unknown) => {} };
  vi.stubGlobal("self", workerScope);
  vi.stubGlobal("window", { addEventListener() {} });
  await import("../src/host/collaboration/shared.worker");
  vi.stubGlobal(
    "SharedWorker",
    class {
      port: {
        onmessage?: (event: { data: unknown }) => void;
        postMessage: (data: unknown) => void;
        start: () => void;
      };
      constructor() {
        const workerPort = {
          onmessage: undefined as
            undefined | ((event: { data: unknown }) => void),
          postMessage: (data: unknown) =>
            queueMicrotask(() => this.port.onmessage?.({ data })),
          start() {},
        };
        this.port = {
          postMessage: (data: unknown) =>
            queueMicrotask(() => workerPort.onmessage?.({ data })),
          start() {},
        };
        workerScope.onconnect({ ports: [workerPort] });
      }
    },
  );
  const seed = () =>
    ({
      blocks: [{ id: "t1", type: "title", content: "Hi" }],
      settings: { width: 600 },
    }) as unknown as TemplateContent;
  const a = createSharedCollaboration({
    user: { id: "ada", name: "Ada" },
    seed,
  });
  const b = createSharedCollaboration({
    user: { id: "grace", name: "Grace" },
    seed,
  });
  const handlers = (): CollaborationHandlers => ({
    onBatch() {},
    onResync() {},
    onLock() {},
    onUnlock: vi.fn(),
    onMembers() {},
    onConnectionChange() {},
  });
  const observer = handlers();
  await a.templates.load("tpl");
  const joinedA = await a.collaboration.join(
    "tpl",
    { sessionId: "a", signal: new AbortController().signal },
    handlers(),
  );
  const joinedB = await b.collaboration.join(
    "tpl",
    { sessionId: "b", signal: new AbortController().signal },
    observer,
  );
  expect(
    (
      await locksOf(a.collaboration).acquire({
        templateId: "tpl",
        blockId: "t1",
        locale: "de",
      })
    ).locale,
  ).toBe("de");
  expect(
    (
      await locksOf(b.collaboration).acquire({
        templateId: "tpl",
        blockId: "t1",
        locale: "fr",
      })
    ).locale,
  ).toBe("fr");
  expect(
    (
      await locksOf(a.collaboration).renew({
        templateId: "tpl",
        blockId: "t1",
        locale: "de",
      })
    ).locale,
  ).toBe("de");
  await locksOf(a.collaboration).release({
    templateId: "tpl",
    blockId: "t1",
    locale: "de",
  });
  expect(observer.onUnlock).toHaveBeenCalledWith({
    blockId: "t1",
    sessionId: "a",
    locale: "de",
  });
  expect(
    (await b.templates.load("tpl")).locks?.map((lock) => lock.locale),
  ).toEqual(["fr"]);
  joinedA.leave();
  joinedB.leave();
});

/** The real worker module behind a fake SharedWorker, one port per tab. */
async function connectWorker(): Promise<void> {
  const workerScope = { onconnect: (_event: unknown) => {} };
  vi.stubGlobal("self", workerScope);
  vi.stubGlobal("window", { addEventListener() {} });
  await import("../src/host/collaboration/shared.worker");
  vi.stubGlobal(
    "SharedWorker",
    class {
      onerror: (() => void) | null = null;
      port: {
        onmessage?: (event: { data: unknown }) => void;
        postMessage: (data: unknown) => void;
        start: () => void;
      };
      constructor() {
        const workerPort = {
          onmessage: undefined as
            undefined | ((event: { data: unknown }) => void),
          postMessage: (data: unknown) =>
            queueMicrotask(() => this.port.onmessage?.({ data })),
          start() {},
        };
        this.port = {
          postMessage: (data: unknown) =>
            queueMicrotask(() => workerPort.onmessage?.({ data })),
          start() {},
        };
        workerScope.onconnect({ ports: [workerPort] });
      }
    },
  );
}

function seedContent(): TemplateContent {
  return {
    blocks: [{ id: "t1", type: "title", content: "Hi" }],
    settings: { width: 600 },
  } as unknown as TemplateContent;
}

function spyHandlers() {
  return {
    onBatch: vi.fn(),
    onResync: vi.fn(),
    onLock: vi.fn(),
    onUnlock: vi.fn(),
    onMembers: vi.fn(),
    onConnectionChange: vi.fn(),
  } satisfies CollaborationHandlers;
}

it("sends object resync events and exposes a guest's null member id", async () => {
  await connectWorker();
  const seed = () => createDefaultTemplateContent();
  const a = createSharedCollaboration({
    user: { id: "ada", name: "Ada" },
    seed,
  });
  const b = createSharedCollaboration({
    user: { id: "grace", name: "Grace" },
    seed,
  });
  const guest = createSharedCollaboration({ user: null, seed });
  await a.templates.load("resync");
  const signal = new AbortController().signal;
  await a.collaboration.join(
    "resync",
    { sessionId: "a", signal },
    spyHandlers(),
  );
  const observer = spyHandlers();
  await b.collaboration.join("resync", { sessionId: "b", signal }, observer);
  const joinedGuest = await guest.collaboration.join(
    "resync",
    { sessionId: "guest", signal },
    spyHandlers(),
  );
  expect(
    joinedGuest.members.find((member) => member.sessionId === "guest"),
  ).toMatchObject({ id: null, type: "guest" });

  await a.collaboration.submit("resync", {
    batchId: "replace-1",
    baseRevision: 0,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    origin: "edit",
    ops: [{ op: "setContent", content: seed() }],
  });
  for (let i = 0; i < 10; i++) await Promise.resolve();
  expect(observer.onResync).toHaveBeenCalledWith({
    revision: 1,
    actor: { type: "user", id: "ada", name: "Ada", sessionId: "a" },
  });
});

it("joins again after the server let a silent tab's session lapse, and receives broadcasts", async () => {
  vi.useFakeTimers();
  await connectWorker();
  const { MEMBER_TTL_MS } = await import("../src/host/collaboration/server");
  const a = createSharedCollaboration({
    user: { id: "ada", name: "Ada" },
    seed: seedContent,
  });
  const b = createSharedCollaboration({
    user: { id: "grace", name: "Grace" },
    seed: seedContent,
  });
  await a.templates.load("lapse");
  const handlersA = spyHandlers();
  await a.collaboration.join(
    "lapse",
    { sessionId: "a", signal: new AbortController().signal },
    handlersA,
  );
  await b.collaboration.join(
    "lapse",
    { sessionId: "b", signal: new AbortController().signal },
    spyHandlers(),
  );

  // Both tabs were throttled past the TTL; the worker's sweep drops them,
  // then their next heartbeats arrive.
  vi.setSystemTime(Date.now() + MEMBER_TTL_MS + 1);
  await vi.advanceTimersByTimeAsync(5_000);

  expect(handlersA.onResync).toHaveBeenCalledWith({ revision: 0 });
  expect(handlersA.onMembers).toHaveBeenCalled();

  await locksOf(b.collaboration).acquire({
    templateId: "lapse",
    blockId: "t1",
  });
  await vi.advanceTimersByTimeAsync(0);
  expect(handlersA.onLock).toHaveBeenCalledWith(
    expect.objectContaining({ blockId: "t1" }),
  );
});

it("rejects waiting requests when the worker fails to start", async () => {
  vi.stubGlobal("window", { addEventListener() {} });
  let worker: { onerror: (() => void) | null } | null = null;
  vi.stubGlobal(
    "SharedWorker",
    class {
      onerror: (() => void) | null = null;
      port = { postMessage() {}, start() {}, onmessage: null };
      constructor() {
        worker = this;
      }
    },
  );
  const shared = createSharedCollaboration({ user: null, seed: seedContent });

  const load = shared.templates.load("broken");
  worker!.onerror?.();

  await expect(load).rejects.toThrow(
    "The playground's collaboration backend (a SharedWorker) failed to start.",
  );
});
