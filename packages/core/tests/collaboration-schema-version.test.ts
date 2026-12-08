import { describe, expect, it, vi } from "vitest";
import {
  CollaborationConflict,
  safeClone,
  type TemplateContent,
} from "@templatical/types";
import { useEditor } from "../src/editor";
import { FakeCollaborationServer } from "./helpers/fake-collaboration-server";
import {
  BASE,
  gateSubmit,
  openClient,
  settle,
} from "./helpers/collaboration-harness";

/** BASE as a backend stored it before 1.0: no schemaVersion. */
function storedV0(): TemplateContent {
  const { schemaVersion: _, ...rest } = safeClone(BASE);
  return rest as TemplateContent;
}

/** A backend still storing the old shape. */
function v0Server(): FakeCollaborationServer {
  const server = new FakeCollaborationServer(BASE);
  server.content = storedV0();
  return server;
}

describe("collaboration: a template migrated on load", () => {
  it("sends the migrated content back once, as a setContent with no undo step", async () => {
    const server = v0Server();
    const client = await openClient(server, "ada");

    expect(server.submitted).toHaveLength(1);
    expect(server.submitted[0].ops).toEqual([
      { op: "setContent", content: client.editor.content.value },
    ]);
    expect(server.content).toEqual({ schemaVersion: 1, ...storedV0() });
    expect(client.collaboration.canUndo.value).toBe(false);
    expect(client.notices).toEqual([]);
    expect(client.errors).toEqual([]);

    await client.editor.load(server.templateId);
    await settle();
    expect(server.submitted).toHaveLength(1);
    client.scope.stop();
  });

  it("sends nothing when the backend stores the current version", async () => {
    const server = new FakeCollaborationServer(BASE);
    const client = await openClient(server, "ada");

    expect(server.content.schemaVersion).toBe(1);
    expect(server.submitted).toEqual([]);
    client.scope.stop();
  });

  it("sends again when a later load finds the old shape stored", async () => {
    const server = new FakeCollaborationServer(BASE);
    const client = await openClient(server, "ada");
    server.content = storedV0();

    await client.editor.load(server.templateId);
    await settle();

    expect(server.submitted.map((batch) => batch.ops[0].op)).toEqual([
      "setContent",
    ]);
    expect(server.content.schemaVersion).toBe(1);
    expect(client.notices).toEqual([]);
    client.scope.stop();
  });

  it("migrates and sends on a backend re-sync that returns the old shape", async () => {
    const server = new FakeCollaborationServer(BASE);
    const client = await openClient(server, "ada", {
      loadTemplate: async () => ({ ...server.template(), content: storedV0() }),
    });
    vi.spyOn(client.provider, "operationsAfter").mockResolvedValue({
      revision: 0,
      resync: true,
    });

    client.handlers().onResync(1);
    await settle();

    expect(server.submitted.map((batch) => batch.ops[0].op)).toEqual([
      "setContent",
    ]);
    expect(client.editor.content.value.schemaVersion).toBe(1);
    client.scope.stop();
  });

  it("keeps a migrated load's record when a dropped load of the same id finds current content", async () => {
    const answers = [storedV0(), { schemaVersion: 1, ...storedV0() }];
    const editor = useEditor({
      templates: {
        load: async (id: string) => ({ id, content: answers.shift()! }),
        create: false,
        save: async () => {
          throw new Error("unused");
        },
      },
    });

    await editor.load("tpl-1");
    await editor.load("tpl-1", () => false);

    expect(editor.takeMigratedTemplate("tpl-1")).toBe(true);
    expect(editor.takeMigratedTemplate("tpl-1")).toBe(false);
  });

  it("tries again after the backend refuses the migration, once the store still has the old shape", async () => {
    const server = v0Server();
    const provider = server.provider("ada");
    const submit = provider.submit.bind(provider);
    let refused = false;
    provider.submit = vi.fn(async (templateId, batch) => {
      if (!refused) {
        refused = true;
        server.submitted.push(safeClone(batch));
        throw new CollaborationConflict("moved on", {
          code: "precondition_failed",
        });
      }
      return submit(templateId, batch);
    });
    const client = await openClient(server, "ada", { provider });
    await settle();

    expect(server.submitted.map((batch) => batch.ops[0].op)).toEqual([
      "setContent",
      "setContent",
    ]);
    expect(server.content.schemaVersion).toBe(1);
    expect(client.notices).toEqual([]);
    client.scope.stop();
  });

  it("tries again when another session's batch lands before the migration is sent", async () => {
    const server = new FakeCollaborationServer(BASE);
    const client = await openClient(server, "ada");
    const { release } = gateSubmit(client.provider);
    client.editor.updateBlock("t1", { content: "Held" });
    await settle();
    server.content = { ...storedV0(), blocks: server.content.blocks };

    await client.editor.load(server.templateId);
    await settle();
    server.pushAs(
      { type: "user", id: "bob", name: "Bob", sessionId: "s-bob" },
      [{ op: "deleteBlock", blockId: "d1" }],
    );
    server.deliverAll();
    await settle();
    release();
    await settle();
    await settle();

    expect(server.content.schemaVersion).toBe(1);
    expect(server.content.blocks.map((block) => block.id)).toEqual([
      "t1",
      "s1",
    ]);
    expect(client.notices).toEqual([]);
    client.scope.stop();
  });
});
