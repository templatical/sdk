import { describe, expect, it, vi } from "vitest";
import { effectScope, reactive, ref } from "@vue/reactivity";
import {
  CollaborationConflict,
  safeClone,
  type TemplateContent,
} from "@templatical/types";
import { useEditor } from "../src/editor";
import {
  useCollaboration,
  type CollaborationEditor,
} from "../src/collaboration";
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
  it("skips a covered newer batch when reload advances revision during catch-up", async () => {
    const server = new FakeCollaborationServer(BASE);
    const provider = server.provider("ada");
    let answer!: (result: {
      revision: number;
      batches: typeof server.log;
    }) => void;
    provider.operationsAfter = vi.fn(
      () => new Promise((resolve) => (answer = resolve)),
    );
    const loadTemplate = vi.fn(async () => server.template());
    const client = await openClient(server, "ada", { provider, loadTemplate });
    client.handlers().onResync({ revision: 1 });
    await settle();
    expect(provider.operationsAfter).toHaveBeenCalledTimes(1);

    const covered = server.pushAs(
      { type: "user", id: "bob", name: "Bob", sessionId: "s-bob" },
      [{ op: "deleteBlock", blockId: "d1" }],
    );
    client.handlers().onBatch({ ...covered, schemaVersion: 2 });
    await settle();
    expect(client.collaboration.revision.value).toBe(1);
    expect(loadTemplate).toHaveBeenCalledTimes(1);

    answer({ revision: 1, batches: [{ ...covered, schemaVersion: 2 }] });
    await settle();
    expect(loadTemplate).toHaveBeenCalledTimes(1);
    expect(client.editor.content.value.blocks.map((block) => block.id)).toEqual(
      ["t1", "s1"],
    );
    client.scope.stop();
  });

  it("reloads once for two newer batches in one catch-up response", async () => {
    const server = new FakeCollaborationServer(BASE);
    const provider = server.provider("ada");
    provider.operationsAfter = vi.fn(async () => ({
      revision: 2,
      batches: [1, 2].map((revision) => ({
        revision,
        batchId: `future-${revision}`,
        schemaVersion: 2,
        origin: "edit" as const,
        actor: {
          type: "user" as const,
          id: "grace",
          name: "Grace",
          sessionId: "grace",
        },
        ops: [{ op: "deleteBlock" as const, blockId: "t1" }],
      })),
    }));
    const loadTemplate = vi.fn(async () => server.template());
    const client = await openClient(server, "ada", { provider, loadTemplate });
    client.handlers().onResync({ revision: 2 });
    await settle();
    expect(provider.operationsAfter).toHaveBeenCalledTimes(1);
    expect(loadTemplate).toHaveBeenCalledTimes(1);
    expect(client.editor.content.value.blocks[0].id).toBe("t1");
    client.scope.stop();
  });
  it("reports a CollaborationConflict schema refusal with its own code", async () => {
    const server = new FakeCollaborationServer(BASE);
    const provider = server.provider("ada");
    const submit = provider.submit.bind(provider);
    let first = true;
    provider.submit = vi.fn(async (templateId, batch) => {
      if (first) {
        first = false;
        throw new CollaborationConflict("Unsupported version", {
          code: "schema_version_unsupported",
        });
      }
      return submit(templateId, batch);
    });
    const client = await openClient(server, "ada", { provider });
    client.editor.updateBlock("t1", { content: "Changed" });
    client.collaboration.flush();
    await settle();
    expect(provider.submit).toHaveBeenCalledTimes(1);
    expect(client.notices).toEqual([
      { type: "editRefused", code: "schema_version_unsupported" },
    ]);
    expect(
      (client.editor.content.value.blocks[0] as { content: string }).content,
    ).toBe("Hi");
    client.editor.updateBlock("t1", { content: "Later" });
    client.collaboration.flush();
    await settle();
    expect(provider.submit).toHaveBeenCalledTimes(2);
    expect((server.content.blocks[0] as { content: string }).content).toBe(
      "Later",
    );
    client.scope.stop();
  });

  it("stops retrying a schema refusal with no statusCode and sends later edits", async () => {
    const server = new FakeCollaborationServer(BASE);
    const provider = server.provider("ada");
    const submit = provider.submit.bind(provider);
    let first = true;
    provider.submit = vi.fn(async (templateId, batch) => {
      if (first) {
        first = false;
        throw { code: "schema_version_unsupported" };
      }
      return submit(templateId, batch);
    });
    const client = await openClient(server, "ada", { provider });
    client.editor.updateBlock("t1", { content: "Rejected" });
    client.collaboration.flush();
    await settle();
    expect(provider.submit).toHaveBeenCalledTimes(1);
    expect(client.notices).toEqual([
      { type: "editRefused", code: "schema_version_unsupported" },
    ]);

    client.editor.updateBlock("t1", { content: "Later" });
    client.collaboration.flush();
    await settle();
    expect(provider.submit).toHaveBeenCalledTimes(2);
    expect((server.content.blocks[0] as { content: string }).content).toBe(
      "Later",
    );
    client.scope.stop();
  });

  it("has the reference fake backend refuse malformed batch fields", async () => {
    const server = new FakeCollaborationServer(BASE);
    const provider = server.provider("ada");
    for (const [schemaVersion, origin, code] of [
      [null, "edit", "schema_version_unsupported"],
      [1, "typo", "invalid_operation"],
    ] as const) {
      await expect(
        provider.submit(server.templateId, {
          batchId: `bad-${String(schemaVersion)}-${origin}`,
          baseRevision: 0,
          schemaVersion: schemaVersion as number,
          origin: origin as "edit",
          ops: [{ op: "deleteBlock", blockId: "t1" }],
        }),
      ).rejects.toMatchObject({ code });
      expect(server.revision).toBe(0);
      expect(server.content).toEqual(BASE);
    }
  });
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

  describe("normalizeMigrated", () => {
    /** Stands in for the editor's merge-tag pass: marks the title. */
    const mark = (content: TemplateContent): TemplateContent => ({
      ...content,
      blocks: content.blocks.map((block) =>
        block.id === "t1"
          ? ({ ...block, content: "Hi!" } as typeof block)
          : block,
      ),
    });
    const titleOf = (content: TemplateContent) =>
      (content.blocks[0] as { content: string }).content;

    it("runs once after migration on load, and the session sends the normalized content once", async () => {
      const server = v0Server();
      const normalizeMigrated = vi.fn(mark);
      const client = await openClient(server, "ada", { normalizeMigrated });

      expect(titleOf(client.editor.content.value)).toBe("Hi!");
      expect(normalizeMigrated).toHaveBeenCalledTimes(1);
      expect(normalizeMigrated.mock.calls[0][0].schemaVersion).toBe(1);
      expect(server.submitted).toHaveLength(1);
      expect(server.submitted[0].ops).toEqual([
        { op: "setContent", content: client.editor.content.value },
      ]);
      expect(titleOf(server.content)).toBe("Hi!");
      expect(client.editor.takeMigratedTemplate(server.templateId)).toBe(false);
      client.scope.stop();
    });

    it("is not called for content stored at the current version", async () => {
      const server = new FakeCollaborationServer(BASE);
      const normalizeMigrated = vi.fn(mark);
      const client = await openClient(server, "ada", { normalizeMigrated });

      expect(normalizeMigrated).not.toHaveBeenCalled();
      expect(titleOf(client.editor.content.value)).toBe("Hi");
      expect(server.submitted).toEqual([]);
      client.scope.stop();
    });

    it("runs on a backend re-sync that returns the old shape", async () => {
      const server = new FakeCollaborationServer(BASE);
      const normalizeMigrated = vi.fn(mark);
      const client = await openClient(server, "ada", {
        normalizeMigrated,
        loadTemplate: async () => ({
          ...server.template(),
          content: storedV0(),
        }),
      });
      vi.spyOn(client.provider, "operationsAfter").mockResolvedValue({
        revision: 0,
        resync: true,
      });

      client.handlers().onResync({ revision: 1 });
      await settle();

      expect(normalizeMigrated).toHaveBeenCalledTimes(1);
      expect(titleOf(client.editor.content.value)).toBe("Hi!");
      expect(server.submitted.map((batch) => batch.ops[0].op)).toEqual([
        "setContent",
      ]);
      client.scope.stop();
    });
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

    client.handlers().onResync({ revision: 1 });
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

  it("stops after a refusal that isn't a stale base, instead of reloading again", async () => {
    const server = v0Server();
    server.failNextSubmit = new CollaborationConflict("Held", {
      code: "template_locked",
    });
    const loadTemplate = vi.fn(async () => server.template());
    const client = await openClient(server, "ada", { loadTemplate });
    await settle();
    await settle();

    expect(server.submitted).toHaveLength(1);
    expect(loadTemplate).not.toHaveBeenCalled();
    expect(client.notices).toEqual([]);
    client.scope.stop();
  });

  it("ignores a re-sync that answers with an older revision than the session holds", async () => {
    const server = new FakeCollaborationServer(BASE);
    let held: (() => void) | null = null;
    const stale = server.template();
    const loadTemplate = vi.fn(
      () =>
        new Promise<ReturnType<typeof server.template>>((resolve) => {
          held = () => resolve(stale);
        }),
    );
    const client = await openClient(server, "ada", { loadTemplate });
    vi.spyOn(client.provider, "operationsAfter").mockResolvedValueOnce({
      revision: 0,
      resync: true,
    });
    client.handlers().onResync({ revision: 1 });
    await settle();
    server.pushAs(
      { type: "user", id: "bob", name: "Bob", sessionId: "s-bob" },
      [{ op: "deleteBlock", blockId: "d1" }],
    );
    server.deliverAll();
    await settle();
    expect(client.collaboration.revision.value).toBe(1);

    held!();
    await settle();

    expect(client.collaboration.revision.value).toBe(1);
    expect(client.editor.content.value.blocks.map((b) => b.id)).toEqual([
      "t1",
      "s1",
    ]);
    client.scope.stop();
  });

  it("ignores a same-id load that answers with an older revision at the old shape", async () => {
    const server = v0Server();
    const stale = server.template();
    let answer: ((template: typeof stale) => void) | null = null;
    const load = vi.fn(async () => server.template());
    const client = await openClient(server, "ada", {
      templates: { ...server.templatesProvider(), load },
    });
    await settle();
    expect(client.collaboration.revision.value).toBe(1);

    load.mockImplementationOnce(
      () => new Promise((resolve) => (answer = resolve)),
    );
    const loading = client.editor.load(server.templateId);
    server.pushAs(
      { type: "user", id: "bob", name: "Bob", sessionId: "s-bob" },
      [{ op: "deleteBlock", blockId: "d1" }],
    );
    server.deliverAll();
    answer!(stale);
    await loading;
    await settle();

    const { content } = client.editor;
    expect(content.value.schemaVersion).toBe(1);
    expect(content.value.blocks.map((b) => b.id)).toEqual(["t1", "s1"]);
    expect(content.value).toEqual(server.content);
    expect(client.editor.takeMigratedTemplate(server.templateId)).toBe(false);
    client.scope.stop();
  });

  it("puts the migrated content on a canvas that holds the old shape", async () => {
    const server = v0Server();
    const scope = effectScope();
    const client = scope.run(() => {
      const state = reactive({
        template: server.template(),
        selectedBlockId: null as string | null,
        isLoading: false,
      });
      const content = ref(storedV0());
      const editor: CollaborationEditor = {
        state,
        content,
        selectBlock: () => {},
        setContent: (value) => {
          content.value = value;
        },
        markDirty: () => {},
      };
      const collaboration = useCollaboration({
        provider: server.provider("ada"),
        loadTemplate: async () => server.template(),
      });
      collaboration.attach(editor);
      return { content };
    })!;
    await settle();

    expect(client.content.value.schemaVersion).toBe(1);
    expect(server.content.schemaVersion).toBe(1);
    scope.stop();
  });

  it("stops sending the migration for the session after a lock refusal, even when catch-up keeps re-syncing", async () => {
    const server = v0Server();
    const provider = server.provider("ada");
    provider.submit = vi.fn(async () => {
      throw new CollaborationConflict("Held", { code: "template_locked" });
    });
    provider.operationsAfter = vi.fn(async () => ({
      revision: server.revision,
      resync: true as const,
    }));
    const loadTemplate = vi.fn(async () => server.template());
    const client = await openClient(server, "ada", { provider, loadTemplate });
    for (let i = 0; i < 5; i++) await settle();

    expect(provider.submit).toHaveBeenCalledTimes(1);
    expect(loadTemplate.mock.calls.length).toBeLessThanOrEqual(1);
    expect(client.notices).toEqual([]);
    client.scope.stop();
  });
});
