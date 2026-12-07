import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CollaborationHandlers,
  CollaborationJoin,
  CollaborationJoinSession,
  TemplatesProvider,
} from "@templatical/types";
import {
  BASE,
  gate,
  openClient,
  settle,
} from "./helpers/collaboration-harness";
import { FakeCollaborationServer } from "./helpers/fake-collaboration-server";

describe("join's abort signal", () => {
  let server: FakeCollaborationServer;

  beforeEach(() => {
    server = new FakeCollaborationServer(BASE);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** A provider whose first join waits until `answer` or `fail` is called. */
  function heldJoin() {
    const provider = server.provider("Ada");
    const join = provider.join.bind(provider);
    const sessions: CollaborationJoinSession[] = [];
    const held = gate();
    let failure: Error | null = null;
    const handlers: CollaborationHandlers[] = [];
    vi.spyOn(provider, "join").mockImplementation(async (...args) => {
      sessions.push(args[1]);
      handlers.push(args[2]);
      if (sessions.length > 1) return join(...args);
      await held.wait;
      if (failure) throw failure;
      return join(...args);
    });
    return {
      provider,
      sessions,
      handlers,
      answer: held.open,
      fail: (error: Error) => {
        failure = error;
        held.open();
      },
    };
  }

  /** Templates that load any id as the server's template under that id. */
  const anyId = (): TemplatesProvider => ({
    load: async (id) => ({ ...server.template(), id }),
    create: false,
    save: async () => server.template(),
  });

  it("passes the session id and an unaborted signal", async () => {
    const { provider, sessions, answer } = heldJoin();
    const client = await openClient(server, "Ada", { provider });
    expect(sessions).toHaveLength(1);
    expect(sessions[0].sessionId).toBe(client.collaboration.sessionId);
    expect(sessions[0].signal.aborted).toBe(false);
    answer();
    await settle();
    expect(client.collaboration.connection.value).toBe("connected");
  });

  it("aborts a join still unanswered when the editor is destroyed", async () => {
    const { provider, sessions, fail } = heldJoin();
    const client = await openClient(server, "Ada", { provider });
    client.collaboration.destroy();
    expect(sessions[0].signal.aborted).toBe(true);
    fail(new Error("aborted"));
    await settle();
    // The provider rejecting an aborted join is no error.
    expect(client.errors).toEqual([]);
  });

  it("aborts a join still unanswered when another template is loaded", async () => {
    const { provider, sessions } = heldJoin();
    const client = await openClient(server, "Ada", {
      provider,
      templates: anyId(),
    });
    await client.editor.load("tpl_other");
    await settle();
    expect(sessions.map((session) => session.signal.aborted)).toEqual([
      true,
      false,
    ]);
  });

  it("can abort a join that resolved before core took its result, and still leaves it", async () => {
    const provider = server.provider("Ada");
    const join = provider.join.bind(provider);
    const sessions: CollaborationJoinSession[] = [];
    const leave = vi.fn();
    let destroy = () => {};
    vi.spyOn(provider, "join").mockImplementation(
      async (...args): Promise<CollaborationJoin> => {
        sessions.push(args[1]);
        const joined = await join(...args);
        // The editor closes in the same turn the join resolves, before
        // core's fulfilment handler runs.
        queueMicrotask(() => destroy());
        return { ...joined, leave };
      },
    );
    const client = await openClient(server, "Ada", {
      provider,
      load: false,
    });
    destroy = () => client.collaboration.destroy();
    await client.editor.load(server.templateId);
    await settle();
    expect(sessions[0].signal.aborted).toBe(true);
    expect(leave).toHaveBeenCalledTimes(1);
    expect(client.errors).toEqual([]);
  });

  it("never aborts a join after core has taken its result, and leaves it instead", async () => {
    const provider = server.provider("Ada");
    const join = provider.join.bind(provider);
    const sessions: CollaborationJoinSession[] = [];
    const leave = vi.fn();
    vi.spyOn(provider, "join").mockImplementation(
      async (...args): Promise<CollaborationJoin> => {
        sessions.push(args[1]);
        const joined = await join(...args);
        return { ...joined, leave };
      },
    );
    const client = await openClient(server, "Ada", { provider });
    client.collaboration.destroy();
    expect(sessions[0].signal.aborted).toBe(false);
    expect(leave).toHaveBeenCalledTimes(1);
  });

  /**
   * A provider whose joins each return their own `leave` (or `shared`), with
   * the second join — a reconnect's — held until `answer`.
   */
  function reconnectRace(shared?: () => void) {
    const provider = server.provider("Ada");
    const join = provider.join.bind(provider);
    const sessions: CollaborationJoinSession[] = [];
    const leaves = [vi.fn(), vi.fn()];
    const held = gate();
    vi.spyOn(provider, "join").mockImplementation(
      async (...args): Promise<CollaborationJoin> => {
        const index = sessions.push(args[1]) - 1;
        if (index === 1) await held.wait;
        const joined = await join(...args);
        return { ...joined, leave: shared ?? leaves[index] };
      },
    );
    return { provider, sessions, leaves, answer: held.open };
  }

  /** Drop the connection and bring it back, so the editor re-joins. */
  function reconnect(client: Awaited<ReturnType<typeof openClient>>) {
    client.handlers().onConnectionChange("reconnecting");
    client.handlers().onConnectionChange("connected");
  }

  it("leaves a reconnect's result that arrives after the editor closed", async () => {
    const { provider, sessions, leaves, answer } = reconnectRace();
    const client = await openClient(server, "Ada", { provider });
    reconnect(client);
    expect(sessions).toHaveLength(2);
    client.collaboration.destroy();
    expect(sessions[1].signal.aborted).toBe(true);
    expect(leaves[0]).toHaveBeenCalledTimes(1);
    answer();
    await settle();
    expect(leaves[1]).toHaveBeenCalledTimes(1);
    expect(leaves[0]).toHaveBeenCalledTimes(1);
  });

  it("leaves once when a reconnect's result shares the leave already called", async () => {
    const shared = vi.fn();
    const { provider, answer } = reconnectRace(shared);
    const client = await openClient(server, "Ada", { provider });
    reconnect(client);
    client.collaboration.destroy();
    answer();
    await settle();
    expect(shared).toHaveBeenCalledTimes(1);
  });

  it("reports a rejected join while the template is still open", async () => {
    const { provider, fail } = heldJoin();
    const client = await openClient(server, "Ada", { provider });
    fail(new Error("The event stream closed."));
    await settle();
    expect(client.errors.map((error) => error.message)).toEqual([
      "The event stream closed.",
    ]);
    expect(client.collaboration.connection.value).toBe("offline");
  });

  it("aborts an unanswered join when a reconnect joins again, and ignores its rejection", async () => {
    const { provider, sessions, handlers, fail } = heldJoin();
    const client = await openClient(server, "Ada", { provider });
    handlers[0].onConnectionChange("reconnecting");
    handlers[0].onConnectionChange("connected");
    await settle();
    expect(sessions.map((session) => session.signal.aborted)).toEqual([
      true,
      false,
    ]);
    fail(new Error("aborted"));
    await settle();
    expect(client.errors).toEqual([]);
    expect(client.collaboration.connection.value).toBe("connected");
  });

  /**
   * `heldJoin`'s provider, with each result's `leave` a spy (or `shared`), so
   * a provider that ignores `signal` can be followed to its late result.
   */
  function heldJoinWithLeaves(shared?: () => void) {
    const held = heldJoin();
    const leaves = [vi.fn(), vi.fn()];
    const join = vi.mocked(held.provider.join).getMockImplementation()!;
    let calls = 0;
    vi.mocked(held.provider.join).mockImplementation(async (...args) => {
      const index = calls++;
      const joined = await join(...args);
      return { ...joined, leave: shared ?? leaves[index] };
    });
    return { ...held, leaves };
  }

  it("leaves a replaced join's late result once the editor has closed", async () => {
    const { provider, handlers, leaves, answer } = heldJoinWithLeaves();
    const client = await openClient(server, "Ada", { provider });
    handlers[0].onConnectionChange("reconnecting");
    handlers[0].onConnectionChange("connected");
    await settle();
    client.collaboration.destroy();
    expect(leaves[1]).toHaveBeenCalledTimes(1);
    // The initial join ignored its signal: it subscribes and answers late.
    answer();
    await settle();
    expect(leaves[0]).toHaveBeenCalledTimes(1);
    expect(leaves[1]).toHaveBeenCalledTimes(1);
  });

  it("runs a shared leave once when a replaced join's late result shares it", async () => {
    const shared = vi.fn();
    const { provider, handlers, answer } = heldJoinWithLeaves(shared);
    const client = await openClient(server, "Ada", { provider });
    handlers[0].onConnectionChange("reconnecting");
    handlers[0].onConnectionChange("connected");
    await settle();
    client.collaboration.destroy();
    answer();
    await settle();
    expect(shared).toHaveBeenCalledTimes(1);
  });

  it("keeps the reconnect's result when the join it replaced answers last", async () => {
    const provider = server.provider("Ada");
    const join = provider.join.bind(provider);
    const leaves = [vi.fn(), vi.fn()];
    const first = gate();
    let calls = 0;
    let firstHandlers: CollaborationHandlers | null = null;
    vi.spyOn(provider, "join").mockImplementation(
      async (...args): Promise<CollaborationJoin> => {
        const index = calls++;
        if (index === 0) {
          firstHandlers = args[2];
          await first.wait;
        }
        const joined = await join(...args);
        return { ...joined, leave: leaves[index] };
      },
    );
    const client = await openClient(server, "Ada", { provider });
    firstHandlers!.onConnectionChange("reconnecting");
    firstHandlers!.onConnectionChange("connected");
    await settle();
    first.open();
    await settle();
    client.collaboration.destroy();
    expect(leaves[1]).toHaveBeenCalledTimes(1);
    expect(leaves[0]).not.toHaveBeenCalled();
  });
});
