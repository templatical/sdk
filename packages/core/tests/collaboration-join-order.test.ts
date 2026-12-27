import { afterEach, describe, expect, it, vi } from "vitest";
import {
  safeClone,
  type CollaborationProvider,
  type TemplateContent,
} from "@templatical/types";
import { FakeCollaborationServer } from "./helpers/fake-collaboration-server";
import {
  BASE,
  gate,
  openClient,
  settle,
  text,
} from "./helpers/collaboration-harness";

/** A server whose template was stored before 1.0. */
function v0Server(): FakeCollaborationServer {
  const server = new FakeCollaborationServer(BASE);
  const { schemaVersion: _, ...rest } = safeClone(BASE);
  server.content = rest as TemplateContent;
  return server;
}

/**
 * A provider that learns its session only once `join` answers, as one that
 * registers the session on its backend does: a call made before that throws.
 */
function lateProvider(server: FakeCollaborationServer) {
  const provider = server.provider("ada");
  const answer = gate();
  const calls: string[] = [];
  let registered = false;
  let failure: Error | null = null;
  const { join, submit } = provider;
  const locks = provider.locks as Exclude<
    CollaborationProvider["locks"],
    false
  >;
  const { acquire } = locks;
  const record = (call: string) =>
    calls.push(registered ? call : `${call} before join`);
  provider.join = async (...args) => {
    await answer.wait;
    if (failure) throw failure;
    const joined = await join.apply(provider, args);
    registered = true;
    return joined;
  };
  provider.submit = async (...args) => {
    record(`submit ${args[1].origin}`);
    return submit.apply(provider, args);
  };
  locks.acquire = async (target) => {
    record(`acquire ${target.blockId}`);
    return acquire.call(locks, target);
  };
  return {
    provider,
    calls,
    answer: answer.open,
    fail: (error: Error) => {
      failure = error;
      answer.open();
    },
  };
}

describe("collaboration: what waits for join", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends a stored template's migration only once join answered", async () => {
    const server = v0Server();
    const late = lateProvider(server);
    const client = await openClient(server, "ada", { provider: late.provider });
    expect(late.calls).toEqual([]);

    late.answer();
    await settle();

    expect(late.calls).toEqual(["submit migration"]);
    expect(server.content.schemaVersion).toBe(1);
    expect(client.notices).toEqual([]);
    expect(client.errors).toEqual([]);
    client.scope.stop();
  });

  it("sends an edit made before join answered, once, after it", async () => {
    const server = new FakeCollaborationServer(BASE);
    const late = lateProvider(server);
    const client = await openClient(server, "ada", { provider: late.provider });
    client.editor.deleteBlock("d1");
    const settled = vi.fn();
    void client.collaboration.settle().then(settled);
    await settle();
    expect(late.calls).toEqual([]);
    expect(settled).not.toHaveBeenCalled();

    late.answer();
    await settle();

    expect(late.calls).toEqual(["submit edit"]);
    expect(settled).toHaveBeenCalledOnce();
    expect(server.content.blocks.map(({ id }) => id)).toEqual(["t1", "s1"]);
    client.scope.stop();
  });

  it("acquires the lock of a block selected before join answered, after it", async () => {
    const server = new FakeCollaborationServer(BASE);
    const late = lateProvider(server);
    const client = await openClient(server, "ada", { provider: late.provider });
    client.editor.selectBlock("t1");
    await settle();
    client.editor.selectBlock("d1");
    await settle();
    expect(late.calls).toEqual([]);

    late.answer();
    await settle();

    expect(late.calls).toEqual(["acquire d1"]);
    expect(client.editor.state.selectedBlockId).toBe("d1");
    client.scope.stop();
  });

  it("sends what waited when join fails", async () => {
    const server = new FakeCollaborationServer(BASE);
    const late = lateProvider(server);
    const client = await openClient(server, "ada", { provider: late.provider });
    client.editor.deleteBlock("d1");
    client.editor.selectBlock("t1");
    await settle();
    expect(late.calls).toEqual([]);

    const failure = new Error("offline");
    late.fail(failure);
    await settle();

    expect(client.errors[0]).toBe(failure);
    expect(late.calls).toContain("submit edit before join");
    expect(late.calls).toContain("acquire t1 before join");
    client.scope.stop();
  });

  it("keeps waiting for the newer join when a reconnect replaces the first", async () => {
    const server = v0Server();
    const provider = server.provider("ada");
    const first = gate();
    const second = gate();
    const { join } = provider;
    let joins = 0;
    provider.join = async (...args) => {
      const mine = ++joins;
      const joined = await join.apply(provider, args);
      await (mine === 1 ? first : second).wait;
      return joined;
    };
    const submit = vi.spyOn(provider, "submit");
    const client = await openClient(server, "ada", { provider });
    client.handlers().onConnectionChange("offline");
    client.handlers().onConnectionChange("connected");
    await settle();
    expect(joins).toBe(2);

    first.open();
    await settle();
    expect(submit).not.toHaveBeenCalled();

    second.open();
    await settle();
    expect(submit).toHaveBeenCalledOnce();
    expect(submit.mock.calls[0][1].origin).toBe("migration");
    client.scope.stop();
  });

  it("doesn't hold sending again while a reconnect's join is unanswered", async () => {
    const server = new FakeCollaborationServer(BASE);
    const provider = server.provider("ada");
    const client = await openClient(server, "ada", { provider });
    provider.join = () => new Promise(() => {});
    client.handlers().onConnectionChange("offline");
    client.handlers().onConnectionChange("connected");
    client.editor.deleteBlock("d1");
    await settle();

    expect(server.content.blocks.map(({ id }) => id)).toEqual(["t1", "s1"]);
    client.scope.stop();
  });

  it("sends an unsent edit when the editor closes before join answered, but not the migration", async () => {
    const server = v0Server();
    const late = lateProvider(server);
    const client = await openClient(server, "ada", { provider: late.provider });
    client.editor.updateBlock("t1", { content: "Bye" });
    client.scope.stop();
    await settle();

    expect(late.calls).toEqual(["submit edit before join"]);
    expect(text(server.content)).toBe("Bye");
  });

  it("sends an unsent edit to its own template when another opens before join answered", async () => {
    const server = new FakeCollaborationServer(BASE);
    const late = lateProvider(server);
    const client = await openClient(server, "ada", {
      provider: late.provider,
      templates: {
        ...server.templatesProvider(),
        load: async (id: string) => ({ id, content: safeClone(BASE) }),
      },
    });
    const submit = vi.spyOn(late.provider, "submit");
    client.editor.deleteBlock("d1");
    await settle();
    expect(submit).not.toHaveBeenCalled();

    await client.editor.load("other");
    await settle();

    expect(submit.mock.calls.map(([id, batch]) => [id, batch.ops])).toEqual([
      [server.templateId, [expect.objectContaining({ op: "deleteBlock" })]],
    ]);
    client.scope.stop();
  });

  it("asks for no lock of a template closed before join answered", async () => {
    const server = new FakeCollaborationServer(BASE);
    const late = lateProvider(server);
    const client = await openClient(server, "ada", { provider: late.provider });
    client.editor.selectBlock("t1");
    await settle();
    client.scope.stop();
    late.answer();
    await settle();

    expect(late.calls).toEqual([]);
  });

  it("sends an unsent edit but takes no lock when the page goes away before join answered", async () => {
    const server = new FakeCollaborationServer(BASE);
    const late = lateProvider(server);
    const listeners = new Map<string, () => void>();
    vi.stubGlobal("window", {
      addEventListener: (type: string, run: () => void) =>
        listeners.set(type, run),
      removeEventListener: () => {},
    });
    try {
      const client = await openClient(server, "ada", {
        provider: late.provider,
      });
      client.editor.deleteBlock("d1");
      client.editor.selectBlock("t1");
      await settle();
      listeners.get("pagehide")!();
      await settle();
      expect(late.calls).toEqual(["submit edit before join"]);
      client.scope.stop();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
