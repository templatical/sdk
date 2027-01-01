import { toRaw } from "@vue/reactivity";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CollaborationProvider,
  TemplatesProvider,
} from "@templatical/types";
import {
  AGENT,
  BASE,
  gate,
  gateSubmit,
  ids,
  openClient,
  settle,
  text,
} from "./helpers/collaboration-harness";
import { FakeCollaborationServer } from "./helpers/fake-collaboration-server";

/**
 * Edits made while `load()` waits for its provider. The open template stays on
 * the canvas until the answer arrives, so they belong to it: they are sent,
 * and a same-id answer keeps them.
 */
describe("collaboration: edits made while a load is pending", () => {
  let server: FakeCollaborationServer;
  let other: FakeCollaborationServer;
  let created: FakeCollaborationServer;

  beforeEach(() => {
    server = new FakeCollaborationServer(BASE);
    other = new FakeCollaborationServer(
      { ...BASE, settings: { ...BASE.settings, width: 700 } },
      "other",
    );
  });

  /**
   * A client whose backends are routed by template id, and whose loads read
   * the template at once and answer when the gate they started under opens.
   */
  async function open() {
    let held: ReturnType<typeof gate> | undefined;
    let failure: Error | undefined;
    const creating = gate();
    const serverOf = (id: string) =>
      id === "created" ? created : id === other.templateId ? other : server;
    const own = server.provider("Ada");
    const second = other.provider("Ada");
    const providerOf = (id: string) =>
      id === "created"
        ? created.provider("Ada")
        : id === other.templateId
          ? second
          : own;
    const provider: CollaborationProvider = {
      ...own,
      join: (id, ...rest) => providerOf(id).join(id, ...rest),
      submit: (id, batch) => providerOf(id).submit(id, batch),
      operationsAfter: (id, revision) =>
        providerOf(id).operationsAfter(id, revision),
    };
    const templates: TemplatesProvider = {
      ...server.templatesProvider(),
      create: async (input) => {
        // Stored as sent, before anything typed while the request is out.
        created = new FakeCollaborationServer(
          structuredClone(toRaw(input.content)),
          "created",
        );
        await creating.wait;
        return created.template();
      },
      load: async (id) => {
        const answer = serverOf(id).template();
        const wait = held?.wait;
        await wait;
        if (failure) throw failure;
        return answer;
      },
    };
    const client = await openClient(server, "Ada", { provider, templates });
    return {
      ...client,
      hold: () => (held = gate()),
      finishCreate: creating.open,
      failWith: (error?: Error) => (failure = error),
    };
  }

  const type = (client: Awaited<ReturnType<typeof open>>, content: string) =>
    client.editor.updateBlock("t1", { content });

  it("sends unsent typing before a same-id answer lands, and keeps it", async () => {
    const a = await open();
    const answer = a.hold();
    const loading = a.editor.load(server.templateId);
    type(a, "Typed");
    answer.open();
    await loading;
    await settle();

    expect(text(a.editor.content.value)).toBe("Typed");
    expect(a.editor.content.value).toEqual(server.content);
    expect(server.submitted.map((batch) => batch.ops)).toEqual([
      [{ op: "updateBlock", blockId: "t1", set: { content: "Typed" } }],
    ]);
    expect(a.notices).toEqual([]);
    a.scope.stop();
  });

  it("sends typing during the request, once the author pauses", async () => {
    vi.useFakeTimers();
    try {
      const a = await open();
      const answer = a.hold();
      const loading = a.editor.load(server.templateId);
      type(a, "Typed");
      await vi.advanceTimersByTimeAsync(500);
      expect(text(server.content)).toBe("Typed");
      expect(a.collaboration.revision.value).toBe(1);

      answer.open();
      await loading;
      await settle();
      expect(text(a.editor.content.value)).toBe("Typed");
      expect(a.collaboration.revision.value).toBe(1);
      expect(server.submits).toBe(1);
      a.scope.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps typing when another session's batch arrives during the request", async () => {
    const a = await open();
    const answer = a.hold();
    const loading = a.editor.load(server.templateId);
    type(a, "Typed");
    server.pushAs(AGENT, [{ op: "updateSettings", set: { width: 640 } }]);
    server.deliver(a.collaboration.sessionId);
    expect(text(a.editor.content.value)).toBe("Typed");
    expect(a.editor.content.value.settings.width).toBe(640);

    answer.open();
    await loading;
    await settle();
    expect(text(a.editor.content.value)).toBe("Typed");
    expect(a.editor.content.value).toEqual(server.content);
    a.scope.stop();
  });

  it("keeps typing when a batch arrives and the load then fails", async () => {
    const a = await open();
    const answer = a.hold();
    a.failWith(new Error("offline"));
    const loading = a.editor.load(server.templateId);
    type(a, "Typed");
    server.pushAs(AGENT, [{ op: "updateSettings", set: { width: 640 } }]);
    server.deliver(a.collaboration.sessionId);
    answer.open();
    await expect(loading).rejects.toThrow("offline");
    await settle();

    expect(text(a.editor.content.value)).toBe("Typed");
    expect(a.editor.content.value).toEqual(server.content);
    a.scope.stop();
  });

  it("undoes the edit made during the request, not the one before it", async () => {
    const a = await open();
    a.editor.updateSettings({ width: 500 });
    a.collaboration.flush();
    await settle();
    const answer = a.hold();
    const loading = a.editor.load(server.templateId);
    type(a, "Typed");
    a.collaboration.undo();
    expect(text(a.editor.content.value)).toBe("Hi");
    expect(a.editor.content.value.settings.width).toBe(500);

    answer.open();
    await loading;
    await settle();
    expect(a.editor.content.value.settings.width).toBe(500);
    expect(a.editor.content.value).toEqual(server.content);
    a.scope.stop();
  });

  it("sends a block move made during the request", async () => {
    const a = await open();
    const answer = a.hold();
    const loading = a.editor.load(server.templateId);
    a.editor.moveBlock("d1", { index: 0 });
    await settle();
    expect(ids(server.content)).toEqual(["d1", "t1", "s1"]);

    answer.open();
    await loading;
    await settle();
    expect(ids(a.editor.content.value)).toEqual(["d1", "t1", "s1"]);
    expect(server.submits).toBe(1);
    a.scope.stop();
  });

  it("sends typing to the template that was open when another one loads", async () => {
    const a = await open();
    const answer = a.hold();
    const loading = a.editor.load(other.templateId);
    type(a, "Typed");
    answer.open();
    await loading;
    await settle();

    expect(text(server.content)).toBe("Typed");
    expect(a.editor.state.template?.id).toBe("other");
    expect(text(a.editor.content.value)).toBe("Hi");
    expect(a.editor.content.value).toEqual(other.content);
    expect(other.submits).toBe(0);
    a.scope.stop();
  });

  it("sends typing made between the answers of two overlapping loads", async () => {
    const a = await open();
    const first = a.hold();
    const firstLoading = a.editor.load(server.templateId);
    const second = a.hold();
    const secondLoading = a.editor.load(server.templateId);
    first.open();
    await firstLoading;
    await settle();
    expect(a.editor.state.isLoading).toBe(true);

    type(a, "Typed");
    second.open();
    await secondLoading;
    await settle();
    expect(text(a.editor.content.value)).toBe("Typed");
    expect(a.editor.content.value).toEqual(server.content);
    expect(server.submits).toBe(1);
    a.scope.stop();
  });

  it("sends typing to the first template after an unanswered batch, once another one is open", async () => {
    const a = await open();
    const { release, spy } = gateSubmit(a.provider);
    a.editor.deleteBlock("d1");
    await settle();
    const answer = a.hold();
    const loading = a.editor.load(other.templateId);
    type(a, "Typed");
    answer.open();
    await loading;
    await settle();
    expect(spy).toHaveBeenCalledTimes(1);

    release();
    await settle();
    expect(spy.mock.calls.map(([id]) => id)).toEqual([
      server.templateId,
      server.templateId,
    ]);
    expect(text(server.content)).toBe("Typed");
    expect(ids(server.content)).toEqual(["t1", "s1"]);
    expect(a.editor.content.value).toEqual(other.content);
    a.scope.stop();
  });

  it("keeps typing after a load that overtook a create still waiting", async () => {
    const a = await open();
    const creating = a.editor.create();
    await a.editor.load(server.templateId);
    await settle();
    expect(a.editor.state.isLoading).toBe(false);
    expect(a.editor.isReplacing.value).toBe(false);

    type(a, "Typed");
    server.pushAs(AGENT, [{ op: "updateSettings", set: { width: 640 } }]);
    server.deliver(a.collaboration.sessionId);
    expect(text(a.editor.content.value)).toBe("Typed");
    await settle();
    expect(a.editor.content.value).toEqual(server.content);

    a.finishCreate();
    await creating;
    await settle();
    expect(a.editor.state.template?.id).toBe(server.templateId);
    expect(a.editor.content.value).toEqual(server.content);
    a.scope.stop();
  });

  it("keeps typing during a second load while an overtaken create still waits", async () => {
    const a = await open();
    const creating = a.editor.create({ content: BASE });
    await a.editor.load(server.templateId);
    const answer = a.hold();
    const loading = a.editor.load(server.templateId);
    type(a, "Typed");
    answer.open();
    await loading;
    await settle();

    expect(text(a.editor.content.value)).toBe("Typed");
    expect(text(server.content)).toBe("Typed");
    a.finishCreate();
    await creating;
    await settle();
    expect(text(a.editor.content.value)).toBe("Typed");
    expect(a.editor.state.template?.id).toBe(server.templateId);
    a.scope.stop();
  });

  it("keeps typing during a second load while a create whose content was replaced waits", async () => {
    const a = await open();
    const first = a.hold();
    const firstLoading = a.editor.load(server.templateId);
    const creating = a.editor.create();
    first.open();
    await firstLoading;
    const second = a.hold();
    const secondLoading = a.editor.load(server.templateId);
    type(a, "Typed");
    server.pushAs(AGENT, [{ op: "updateSettings", set: { width: 640 } }]);
    server.deliver(a.collaboration.sessionId);
    expect(text(a.editor.content.value)).toBe("Typed");
    second.open();
    await secondLoading;
    await settle();

    expect(text(a.editor.content.value)).toBe("Typed");
    expect(text(server.content)).toBe("Typed");
    a.finishCreate();
    await creating;
    a.scope.stop();
  });

  it("sends typing before a load overtakes a create that could still land", async () => {
    const a = await open();
    const creating = a.editor.create({ content: BASE });
    const answer = a.hold();
    const loading = a.editor.load(server.templateId);
    type(a, "Typed");
    server.pushAs(AGENT, [{ op: "updateSettings", set: { width: 640 } }]);
    server.deliver(a.collaboration.sessionId);
    expect(text(a.editor.content.value)).toBe("Typed");
    answer.open();
    await loading;
    await settle();

    expect(text(a.editor.content.value)).toBe("Typed");
    expect(text(server.content)).toBe("Typed");
    a.finishCreate();
    await creating;
    a.scope.stop();
  });

  it("sends typing to the open template before a create with content lands", async () => {
    const a = await open();
    const creating = a.editor.create({ content: other.content });
    type(a, "Typed");
    a.finishCreate();
    await creating;
    await settle();

    expect(text(server.content)).toBe("Typed");
    expect(a.editor.state.template?.id).toBe("created");
    expect(a.editor.content.value).toEqual(other.content);
    a.scope.stop();
  });

  it.each([
    ["sent during the request", true],
    ["still unsent when it answers", false],
  ])(
    "carries typing %s into a create without content as one undo step",
    async (_label, sent) => {
      const a = await open();
      const creating = a.editor.create();
      type(a, "Typed");
      if (sent) a.collaboration.flush();
      a.finishCreate();
      await creating;
      a.collaboration.flush();
      await settle();

      expect(text(server.content)).toBe("Typed");

      expect(a.editor.state.template?.id).toBe("created");
      expect(text(a.editor.content.value)).toBe("Typed");
      expect(text(created.content)).toBe("Typed");
      a.collaboration.undo();
      expect(text(a.editor.content.value)).toBe("Hi");
      expect(a.collaboration.canUndo.value).toBe(false);
      a.collaboration.redo();
      await settle();
      expect(text(created.content)).toBe("Typed");
      a.scope.stop();
    },
  );

  it("sends typing before an older load lands after a newer one failed", async () => {
    const a = await open();
    const older = a.hold();
    const olderLoading = a.editor.load(server.templateId);
    const newer = a.hold();
    const newerLoading = a.editor.load(server.templateId);
    a.failWith(new Error("offline"));
    newer.open();
    await expect(newerLoading).rejects.toThrow("offline");
    a.failWith(undefined);
    expect(a.editor.state.isLoading).toBe(false);

    type(a, "Typed");
    older.open();
    await olderLoading;
    await settle();
    expect(text(a.editor.content.value)).toBe("Typed");
    expect(a.editor.content.value).toEqual(server.content);
    expect(server.submits).toBe(1);
    a.scope.stop();
  });

  it("never sends the loaded content as an edit", async () => {
    const a = await open();
    server.pushAs(AGENT, [
      { op: "updateBlock", blockId: "t1", set: { content: "Remote" } },
    ]);
    const answer = a.hold();
    const loading = a.editor.load(server.templateId);
    answer.open();
    await loading;
    await settle();

    expect(text(a.editor.content.value)).toBe("Remote");
    expect(a.collaboration.canUndo.value).toBe(false);
    expect(server.submits).toBe(0);
    a.scope.stop();
  });
});
