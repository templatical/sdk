import { effectScope } from "@vue/reactivity";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  safeClone,
  type CollaborationProvider,
  type TemplateContent,
} from "@templatical/types";
import { useCollaboration } from "../src/collaboration";
import { useEditor } from "../src/editor";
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
  const joins: Parameters<CollaborationProvider["join"]>[] = [];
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
    joins.push(args);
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
    joins,
    answer: answer.open,
    fail: (error: Error) => {
      failure = error;
      answer.open();
    },
  };
}

/** The arguments of the provider's first `join`, before it answered. */
function joinArgs(late: ReturnType<typeof lateProvider>) {
  return late.joins[0];
}

describe("collaboration: what waits for join", () => {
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

  it("locks blocks of the next template when the closed one's join never answers", async () => {
    const server = new FakeCollaborationServer(BASE);
    const provider = server.provider("ada");
    vi.spyOn(provider, "join").mockImplementationOnce(
      () => new Promise(() => {}),
    );
    const locks = provider.locks as Exclude<
      CollaborationProvider["locks"],
      false
    >;
    const acquire = vi.spyOn(locks, "acquire");
    const client = await openClient(server, "ada", {
      provider,
      templates: {
        ...server.templatesProvider(),
        load: async (id: string) => ({ id, content: safeClone(BASE) }),
      },
    });
    client.editor.selectBlock("t1");
    await settle();
    await client.editor.load("other");
    client.editor.selectBlock("d1");
    await settle();

    expect(
      acquire.mock.calls.map(([{ templateId, blockId }]) => [
        templateId,
        blockId,
      ]),
    ).toEqual([["other", "d1"]]);
    client.scope.stop();
  });

  it("reports a failed join and still sends when onError throws", async () => {
    const server = new FakeCollaborationServer(BASE);
    const late = lateProvider(server);
    const scope = effectScope();
    const { editor, collaboration } = scope.run(() => {
      const collaboration = useCollaboration({
        provider: late.provider,
        loadTemplate: async () => server.template(),
        onError: () => {
          throw new Error("host");
        },
      });
      const editor = useEditor({
        content: safeClone(BASE),
        templates: server.templatesProvider(),
      });
      collaboration.attach(editor);
      return { editor, collaboration };
    })!;
    await editor.load(server.templateId);
    editor.deleteBlock("d1");
    const settled = vi.fn();
    void collaboration.settle().then(settled);
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      late.fail(new Error("offline"));
      await new Promise((resolve) => setTimeout(resolve));
    } finally {
      process.off("unhandledRejection", unhandled);
    }

    expect(unhandled).toHaveBeenCalledOnce();
    expect(late.calls).toEqual(["submit edit before join"]);
    expect(settled).toHaveBeenCalledOnce();
    scope.stop();
  });

  it("sends no migration when onError closes the editor", async () => {
    const server = v0Server();
    const late = lateProvider(server);
    const scope = effectScope();
    const editor = scope.run(() => {
      const collaboration = useCollaboration({
        provider: late.provider,
        loadTemplate: async () => server.template(),
        onError: () => collaboration.destroy(),
      });
      const editor = useEditor({
        content: safeClone(BASE),
        templates: server.templatesProvider(),
      });
      collaboration.attach(editor);
      return editor;
    })!;
    await editor.load(server.templateId);
    late.fail(new Error("offline"));
    await settle();

    expect(late.calls).toEqual([]);
    scope.stop();
  });

  describe("when the page goes away before join answered", () => {
    const listeners = new Map<string, () => void>();
    beforeEach(() => {
      vi.stubGlobal("window", {
        addEventListener: (type: string, run: () => void) =>
          listeners.set(type, run),
        removeEventListener: () => {},
      });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("sends an unsent edit, and the lock request only once the restored page joined", async () => {
      const server = v0Server();
      const late = lateProvider(server);
      const client = await openClient(server, "ada", {
        provider: late.provider,
      });
      client.editor.updateBlock("t1", { content: "Bye" });
      client.editor.selectBlock("d1");
      await settle();
      listeners.get("pagehide")!();
      await settle();
      expect(late.calls).toEqual(["submit edit before join"]);

      late.answer();
      await settle();
      expect(late.calls).toEqual(["submit edit before join", "acquire d1"]);
      expect(server.content.schemaVersion).toBe(1);
      expect(text(server.content)).toBe("Bye");
      client.scope.stop();
    });

    it("holds an edit made on the restored page until join answered, or the page goes away again", async () => {
      const server = new FakeCollaborationServer(BASE);
      const late = lateProvider(server);
      const client = await openClient(server, "ada", {
        provider: late.provider,
      });
      client.editor.updateBlock("t1", { content: "One" });
      listeners.get("pagehide")!();
      await settle();
      client.editor.deleteBlock("d1");
      await settle();
      expect(late.calls).toEqual(["submit edit before join"]);

      listeners.get("pagehide")!();
      await settle();
      expect(late.calls).toEqual([
        "submit edit before join",
        "submit edit before join",
      ]);
      client.editor.deleteBlock("t1");
      await settle();
      expect(late.calls).toHaveLength(2);

      late.answer();
      await settle();
      expect(late.calls.slice(2)).toEqual(["submit edit"]);
      expect(server.content.blocks.some(({ id }) => id === "t1")).toBe(false);
      client.scope.stop();
    });

    it("keeps a migration on its own, and a save waiting for it, until join answered", async () => {
      const server = v0Server();
      const late = lateProvider(server);
      const client = await openClient(server, "ada", {
        provider: late.provider,
      });
      const settled = vi.fn();
      void client.collaboration.settle().then(settled);
      listeners.get("pagehide")!();
      await settle();
      expect(late.calls).toEqual([]);
      expect(settled).not.toHaveBeenCalled();

      late.answer();
      await settle();
      expect(late.calls).toEqual(["submit migration"]);
      expect(settled).toHaveBeenCalledOnce();
      client.scope.stop();
    });

    it("sends no migration a re-sync finds after an edit went out early", async () => {
      const server = v0Server();
      const late = lateProvider(server);
      late.provider.operationsAfter = async () => ({
        revision: 0,
        resync: true,
      });
      const reload = gate();
      const stored = server.template();
      const client = await openClient(server, "ada", {
        provider: late.provider,
        loadTemplate: async () => {
          await reload.wait;
          return stored;
        },
      });
      client.editor.updateBlock("t1", { content: "Bye" });
      const submit = gate();
      const { submit: send } = late.provider;
      late.provider.submit = async (...args) => {
        const answer = send.apply(late.provider, args);
        await submit.wait;
        return answer;
      };
      client.collaboration.settle().catch(() => {});
      const [, , handlers] = joinArgs(late);
      handlers.onResync({ revision: 1 });
      listeners.get("pagehide")!();
      reload.open();
      await settle();
      submit.open();
      await settle();

      expect(late.calls).toEqual(["submit edit before join"]);
      client.scope.stop();
    });
  });

  it("rejects a save that waits only for the migration when the template closes", async () => {
    const server = v0Server();
    const late = lateProvider(server);
    const client = await openClient(server, "ada", { provider: late.provider });
    const saved = client.collaboration.settle();
    client.scope.stop();

    await expect(saved).rejects.toThrow(
      "[Templatical] The template was closed.",
    );
    expect(late.calls).toEqual([]);
  });
});
