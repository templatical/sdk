import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import ts from "typescript";
import * as types from "../../../packages/types/src";
import { renderToMjml } from "../../../packages/renderer/src";
import { useCollaboration } from "../../../packages/core/src/collaboration";
import { useEditor } from "../../../packages/core/src/editor";

const root = join(import.meta.dirname, "../../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/**
 * Run a docs snippet as shown: each value import is bound to the real export,
 * and the names the snippet doesn't declare come from `globals`. The editor
 * mounts into a browser, so `init` is recorded instead; its export is checked
 * against the editor's source.
 */
async function runSnippet(
  name: string,
  results: string,
  init: (config: any) => Promise<unknown>,
  globals: Record<string, unknown>,
  stripExport = false,
) {
  const source = read(`apps/docs/snippets/${name}`);
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true);
  const modules: Record<string, Record<string, unknown>> = {
    "@templatical/types": types as Record<string, unknown>,
    "@templatical/renderer": { renderToMjml },
    "@templatical/editor": { init },
  };
  const bindings: Record<string, unknown> = {};
  for (const node of file.statements) {
    if (!ts.isImportDeclaration(node)) continue;
    const moduleName = (node.moduleSpecifier as ts.StringLiteral).text;
    const imports = node.importClause?.namedBindings;
    if (!node.importClause) {
      expect(moduleName, `${name} imports ${moduleName}`).toBe(
        "@templatical/editor/style.css",
      );
      continue;
    }
    if (!imports || !ts.isNamedImports(imports)) continue;
    expect(modules, `${name} imports ${moduleName}`).toHaveProperty(moduleName);
    for (const entry of imports.elements) {
      if (entry.isTypeOnly || node.importClause.isTypeOnly) continue;
      const exported = (entry.propertyName ?? entry.name).text;
      expect(
        modules[moduleName],
        `${moduleName} exports ${exported}`,
      ).toHaveProperty(exported);
      bindings[entry.name.text] = modules[moduleName][exported];
    }
  }
  const body = file.statements
    .filter((node) => !ts.isImportDeclaration(node))
    .map((node) =>
      stripExport
        ? node.getText(file).replace(/^export /, "")
        : node.getText(file),
    )
    .join("\n");
  const js = ts.transpileModule(body, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    },
  }).outputText;
  const run = new Function(
    ...Object.keys(bindings),
    ...Object.keys(globals),
    `return (async () => { ${js}\nreturn { ${results} }; })();`,
  );
  return run(...Object.values(bindings), ...Object.values(globals));
}

describe("docs pages include the runnable samples", () => {
  it("the contract helper validates submitted batch fields", async () => {
    const { submittedBatchFieldRefusal, applySubmittedOperations } =
      await runSnippet(
        "collaboration-contract.ts",
        "submittedBatchFieldRefusal, applySubmittedOperations",
        async () => undefined,
        {},
        true,
      );
    const valid = {
      batchId: "b1",
      baseRevision: 0,
      schemaVersion: 1,
      origin: "edit",
      ops: [],
    };
    expect(
      submittedBatchFieldRefusal({ ...valid, schemaVersion: 1.5 }),
    ).toEqual({
      code: "schema_version_unsupported",
      message: "Batch schemaVersion must be an integer.",
    });
    expect(submittedBatchFieldRefusal({ ...valid, origin: "typo" })).toEqual({
      code: "invalid_operation",
      message: "Batch origin is invalid.",
    });
    expect(submittedBatchFieldRefusal(valid)).toBeNull();
    expect(
      applySubmittedOperations(
        { schemaVersion: 1, blocks: [], settings: {} },
        { ...valid, origin: "typo" },
      ),
    ).toEqual({
      refusal: {
        status: 422,
        code: "invalid_operation",
        message: "Batch origin is invalid.",
      },
    });
  });

  it("the contract helper refuses a newer stored document", async () => {
    const { applySubmittedOperations } = await runSnippet(
      "collaboration-contract.ts",
      "applySubmittedOperations",
      async () => undefined,
      {},
      true,
    );
    expect(
      applySubmittedOperations(
        { schemaVersion: 2, blocks: [], settings: {} } as types.TemplateContent,
        {
          batchId: "b1",
          baseRevision: 0,
          schemaVersion: 1,
          origin: "edit",
          ops: [
            {
              op: "setContent",
              content: { blocks: [], settings: {} } as types.TemplateContent,
            },
          ],
        },
      ),
    ).toMatchObject({
      refusal: { status: 409, code: "schema_version_unsupported" },
    });
    expect(
      applySubmittedOperations(
        { schemaVersion: 1, blocks: [], settings: {} } as types.TemplateContent,
        {
          batchId: "b2",
          baseRevision: 0,
          schemaVersion: 2,
          origin: "edit",
          ops: [],
        },
      ),
    ).toMatchObject({
      refusal: { status: 409, code: "schema_version_unsupported" },
    });
  });
  it.each([
    ["guide/layout.md", "layout-headless.ts"],
    ["backend/collaboration.md", "collaboration-client.ts"],
    ["api/template-versions.md", "migrate-template.ts"],
  ])("%s includes %s in English and German", (page, snippet) => {
    for (const path of [`apps/docs/${page}`, `apps/docs/de/${page}`])
      expect(read(path)).toContain(`<<< @/snippets/${snippet}`);
  });

  it.each(["", "de/"])(
    "%sbackend/collaboration.md says the sample's paths, events and header are its own transport",
    (language) => {
      const page = read(`apps/docs/${language}backend/collaboration.md`);
      const sentence = page.indexOf("`X-Session-Id`");
      expect(sentence).toBeGreaterThan(-1);
      expect(sentence).toBeLessThan(
        page.indexOf("<<< @/snippets/collaboration-client.ts"),
      );
    },
  );

  it.each(["", "de/"])(
    "%sguide/layout.md and backend/collaboration.md no longer carry the inline samples",
    (language) => {
      const layout = read(`apps/docs/${language}guide/layout.md`);
      expect(layout).not.toContain(
        "const mjml = await renderToMjml(content, { layout });",
      );
      const collaboration = read(
        `apps/docs/${language}backend/collaboration.md`,
      );
      for (const name of ["myRealtime", "myTemplatesProvider"])
        expect(collaboration).not.toContain(name);
    },
  );
});

it("the editor exports the init and stylesheet the collaboration sample imports", () => {
  expect(read("packages/editor/src/index.ts")).toContain(
    "export async function init(",
  );
  expect(
    JSON.parse(read("packages/editor/package.json")).exports,
  ).toHaveProperty("./style.css");
});

describe("the headless layout sample", () => {
  it("composes and renders the default and the German version", async () => {
    const log = vi.fn();
    const result = await runSnippet(
      "layout-headless.ts",
      "content, layout, mjml, composed, germanMjml, german",
      async () => ({}),
      { console: { log } },
    );
    expect(result.content.blocks[0].content).toBe("Welcome");
    expect(result.mjml).toContain("Welcome");
    expect(result.mjml).toContain("Legal notice");
    expect(result.mjml).not.toContain("Impressum");
    expect(result.germanMjml).toContain("Willkommen");
    expect(result.germanMjml).toContain("Impressum");
    expect(result.germanMjml).not.toContain("Welcome");
    expect(result.germanMjml).not.toContain("Legal notice");
    expect(result.german.settings.locale).toBe("de");
    expect(
      result.german.blocks.map((block: { type: string }) => block.type),
    ).not.toContain("slot");
    expect(result.composed.blocks).toHaveLength(2);
    expect(log).toHaveBeenCalledWith(true, true, 2, "de");
  });
});

class FakeEventSource {
  static readonly CLOSED = 2;
  static instances: FakeEventSource[] = [];
  readyState = 0;
  closed = false;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private listeners = new Map<string, ((event: { data: string }) => void)[]>();
  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }
  addEventListener(name: string, listener: (event: { data: string }) => void) {
    this.listeners.set(name, [...(this.listeners.get(name) ?? []), listener]);
  }
  emit(name: string, data: unknown) {
    for (const listener of this.listeners.get(name) ?? [])
      listener({ data: JSON.stringify(data) });
  }
  close() {
    this.closed = true;
    this.readyState = FakeEventSource.CLOSED;
  }
}

/** A fake response: a body, or `json` to control how the body reads. */
type Answer = { status: number; body?: unknown; json?: () => Promise<unknown> };

describe("the collaboration client sample", () => {
  async function mount(
    respond: (url: string, options: RequestInit) => Answer | Promise<Answer>,
  ) {
    FakeEventSource.instances = [];
    const requests: { url: string; options: RequestInit }[] = [];
    // Rejects with the signal's reason once it aborts, as fetch does.
    const fetch = (url: string, options: RequestInit = {}) =>
      new Promise((resolve, reject) => {
        requests.push({ url, options });
        const { signal } = options;
        if (signal?.aborted) return reject(signal.reason);
        signal?.addEventListener("abort", () => reject(signal.reason), {
          once: true,
        });
        Promise.resolve(respond(url, options)).then((answer) =>
          resolve({
            ok: answer.status < 400,
            status: answer.status,
            json: answer.json ?? (async () => answer.body),
          }),
        );
      });
    const load = vi.fn(async () => {});
    let config: any;
    await runSnippet(
      "collaboration-client.ts",
      "editor",
      async (given) => {
        config = given;
        return { load };
      },
      { fetch, EventSource: FakeEventSource },
    );
    return { config, collaboration: config.collaboration, requests, load };
  }
  const ok = () => ({ status: 200, body: { revision: 4 } });
  /** The session argument the editor passes, with its own abort controller. */
  const session = (abort = new AbortController()) => ({
    sessionId: "s1",
    signal: abort.signal,
  });
  /** Join, then open the stream `join` waits for. */
  function joinOpen(
    collaboration: any,
    templateId: string,
    session: { sessionId: string; signal: AbortSignal },
    given: ReturnType<typeof handlers>,
  ) {
    const joining = collaboration.join(templateId, session, given);
    const events = FakeEventSource.instances.at(-1)!;
    events.readyState = 1;
    events.onopen!();
    return joining;
  }
  const handlers = () => ({
    onBatch: vi.fn(),
    onResync: vi.fn(),
    onLock: vi.fn(),
    onUnlock: vi.fn(),
    onMembers: vi.fn(),
    onConnectionChange: vi.fn(),
  });

  it("mounts the editor with the provider and loads the template", async () => {
    const { config, load, requests } = await mount(() => ({
      status: 200,
      body: { id: "tpl_123", revision: 3, content: {} },
    }));
    expect(config.container).toBe("#editor");
    expect(config.user).toEqual({ id: "u_7", name: "Ada Lovelace" });
    expect(Object.keys(config.collaboration).sort()).toEqual([
      "join",
      "locks",
      "operationsAfter",
      "submit",
    ]);
    expect(Object.keys(config.collaboration.locks).sort()).toEqual([
      "acquire",
      "release",
      "renew",
    ]);
    expect(config.templates.create).toBe(false);
    expect(config.templates.save).toBe(false);
    expect(load).toHaveBeenCalledWith("tpl_123");
    expect(await config.templates.load("tpl_123")).toEqual({
      id: "tpl_123",
      revision: 3,
      content: {},
    });
    expect(requests.map((request) => request.url)).toEqual([
      "/api/templates/tpl_123",
    ]);
  });

  it("joins by subscribing first, forwards every event and leaves", async () => {
    const { collaboration, requests } = await mount(() => ({
      status: 200,
      body: { revision: 4, locks: [], members: [] },
    }));
    const given = handlers();
    const abort = new AbortController();
    const joining = collaboration.join("tpl_123", session(abort), given);
    const [events] = FakeEventSource.instances;
    expect(events.url).toBe("/api/templates/tpl_123/events?sessionId=s1");
    // The revision is asked for only once the stream is open.
    await Promise.resolve();
    expect(requests).toEqual([]);
    events.readyState = 1;
    events.onopen!();
    const join = await joining;
    expect(requests).toEqual([
      {
        url: "/api/templates/tpl_123/join",
        options: {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Session-Id": "s1",
          },
          signal: expect.any(AbortSignal),
        },
      },
    ]);
    expect(join).toMatchObject({ revision: 4, locks: [], members: [] });
    events.emit("batch", { revision: 5 });
    events.emit("resync", { revision: 6, actor: { type: "mcp" } });
    events.emit("lock", { blockId: "b1" });
    events.emit("unlock", { blockId: "b1", sessionId: "s2", locale: "de" });
    events.emit("members", [{ sessionId: "s2" }]);
    expect(given.onBatch).toHaveBeenCalledWith({ revision: 5 });
    expect(given.onResync).toHaveBeenCalledWith({ revision: 6, actor: { type: "mcp" } });
    expect(given.onLock).toHaveBeenCalledWith({ blockId: "b1" });
    expect(given.onUnlock).toHaveBeenCalledWith({ blockId: "b1", sessionId: "s2", locale: "de" });
    expect(given.onMembers).toHaveBeenCalledWith([{ sessionId: "s2" }]);
    events.readyState = 0;
    events.onerror!();
    events.readyState = FakeEventSource.CLOSED;
    events.onerror!();
    expect(given.onConnectionChange.mock.calls).toEqual([
      ["connected"],
      ["reconnecting"],
      ["offline"],
    ]);
    join.leave();
    expect(events.closed).toBe(true);
  });

  it("keeps waiting through a stream error the browser retries", async () => {
    const { collaboration, requests } = await mount(() => ({
      status: 200,
      body: { revision: 4, locks: [], members: [] },
    }));
    const given = handlers();
    const joining = collaboration.join("tpl_123", session(), given);
    const [events] = FakeEventSource.instances;
    events.onerror!();
    await Promise.resolve();
    expect(requests).toEqual([]);
    events.readyState = 1;
    events.onopen!();
    expect(await joining).toMatchObject({ revision: 4 });
    expect(requests.map((request) => request.url)).toEqual([
      "/api/templates/tpl_123/join",
    ]);
    expect(given.onConnectionChange.mock.calls).toEqual([
      ["reconnecting"],
      ["connected"],
    ]);
  });

  it("fails the join, without asking the backend, when the browser gives up on the stream", async () => {
    const { collaboration, requests } = await mount(() => ({
      status: 200,
      body: { revision: 4, locks: [], members: [] },
    }));
    const given = handlers();
    const joining = collaboration.join("tpl_123", session(), given);
    const [events] = FakeEventSource.instances;
    events.readyState = FakeEventSource.CLOSED;
    events.onerror!();
    await expect(joining).rejects.toThrow("The event stream closed.");
    expect(requests).toEqual([]);
    expect(given.onConnectionChange.mock.calls).toEqual([["offline"]]);
  });

  it("rejects without opening a stream when the join is already aborted", async () => {
    const { collaboration, requests } = await mount(() => ok());
    const abort = new AbortController();
    abort.abort(new Error("closed"));
    await expect(
      collaboration.join("tpl_123", session(abort), handlers()),
    ).rejects.toThrow("closed");
    expect(FakeEventSource.instances).toEqual([]);
    expect(requests).toEqual([]);
  });

  it("fails a pending /join when the browser gives up on the stream after it opened", async () => {
    let answer = () => {};
    const { collaboration, requests } = await mount(
      () =>
        new Promise((resolve) => {
          answer = () =>
            resolve({
              status: 200,
              body: { revision: 4, locks: [], members: [] },
            });
        }),
    );
    const given = handlers();
    const joining = joinOpen(collaboration, "tpl_123", session(), given);
    await Promise.resolve();
    await Promise.resolve();
    expect(requests.map((request) => request.url)).toEqual([
      "/api/templates/tpl_123/join",
    ]);
    const [events] = FakeEventSource.instances;
    events.readyState = FakeEventSource.CLOSED;
    events.onerror!();
    answer();
    await expect(joining).rejects.toThrow("The event stream closed.");
    expect((requests[0].options.signal as AbortSignal).aborted).toBe(true);
    expect(given.onConnectionChange.mock.calls).toEqual([
      ["connected"],
      ["offline"],
    ]);
  });

  it("fails the join when the stream closes while the /join body is still being read", async () => {
    const { collaboration } = await mount((_url, options) => ({
      status: 200,
      // The headers are in; the body reads until the request is aborted.
      json: () =>
        new Promise((_resolve, reject) =>
          options.signal!.addEventListener(
            "abort",
            () => reject(options.signal!.reason),
            { once: true },
          ),
        ),
    }));
    const joining = joinOpen(collaboration, "tpl_123", session(), handlers());
    for (let i = 0; i < 5; i++) await Promise.resolve();
    const [events] = FakeEventSource.instances;
    events.readyState = FakeEventSource.CLOSED;
    events.onerror!();
    await expect(joining).rejects.toThrow("The event stream closed.");
  });

  it("closes the stream and cancels /join when the editor aborts while it is pending", async () => {
    const { collaboration, requests } = await mount(
      () => new Promise(() => {}),
    );
    const abort = new AbortController();
    const joining = joinOpen(
      collaboration,
      "tpl_123",
      session(abort),
      handlers(),
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(requests).toHaveLength(1);
    abort.abort(new Error("closed"));
    await expect(joining).rejects.toThrow("closed");
    expect(FakeEventSource.instances[0].closed).toBe(true);
    expect((requests[0].options.signal as AbortSignal).aborted).toBe(true);
  });

  it("closes the stream and skips the backend when the editor aborts the join", async () => {
    const { collaboration, requests } = await mount(() => ({
      status: 200,
      body: { revision: 4, locks: [], members: [] },
    }));
    const abort = new AbortController();
    const joining = collaboration.join("tpl_123", session(abort), handlers());
    const [retrying] = FakeEventSource.instances;
    retrying.onerror!();
    abort.abort(new Error("closed"));
    await expect(joining).rejects.toThrow("closed");
    expect(retrying.closed).toBe(true);
    expect(requests).toEqual([]);
  });

  /** The sample's provider driven by the real controller and editor. */
  async function openWithController(
    joinMembers: unknown[],
    answerJoin?: (index: number) => Answer | Promise<Answer>,
  ) {
    const content = { blocks: [], settings: { width: 600 } };
    let joins = 0;
    const { collaboration: provider, requests } = await mount((url) =>
      url.endsWith("/join")
        ? (answerJoin?.(joins++) ?? {
            status: 200,
            body: { revision: 0, locks: [], members: joinMembers },
          })
        : { status: 200, body: {} },
    );
    const errors: Error[] = [];
    const template = async (id: string) =>
      ({ id, revision: 0, content: structuredClone(content) }) as any;
    const controller = useCollaboration({
      provider,
      loadTemplate: template,
      onError: (error) => errors.push(error),
    });
    const editor = useEditor({
      content: structuredClone(content) as any,
      templates: { load: template, create: false, save: template },
      lockedBlocks: controller.locks,
      lockLocale: controller.lockLocale,
      lockSessionId: controller.sessionId,
    });
    controller.attach(editor);
    await editor.load("tpl_123");
    const settle = async () => {
      for (let i = 0; i < 20; i++) await Promise.resolve();
    };
    return { controller, editor, errors, requests, settle };
  }

  it("leaves the editor offline, not connected, when the browser gives up on the stream", async () => {
    const { controller, errors, requests, settle } = await openWithController([
      { sessionId: "s1", name: "Ada" },
    ]);
    const events = FakeEventSource.instances.at(-1)!;
    events.readyState = FakeEventSource.CLOSED;
    events.onerror!();
    await settle();
    expect(controller.connection.value).toBe("offline");
    expect(errors.map((error) => error.message)).toEqual([
      "The event stream closed.",
    ]);
    expect(requests.some((request) => request.url.endsWith("/join"))).toBe(
      false,
    );
    controller.destroy();
  });

  it("closes a stream still retrying when the editor is destroyed, and never joins", async () => {
    const { controller, errors, requests, settle } = await openWithController(
      [],
    );
    const events = FakeEventSource.instances.at(-1)!;
    events.onerror!();
    controller.destroy();
    await settle();
    expect(events.closed).toBe(true);
    expect(errors).toEqual([]);
    expect(requests.some((request) => request.url.endsWith("/join"))).toBe(
      false,
    );
  });

  const ADA = { sessionId: "s1", name: "Ada" };
  const joined = (members: unknown[] = [ADA]): Answer => ({
    status: 200,
    body: { revision: 0, locks: [], members },
  });
  const joinRequests = (requests: { url: string }[]) =>
    requests.filter((request) => request.url.endsWith("/join"));

  it("joins through the reconnect a stream's first open starts after a retry", async () => {
    const { controller, requests, settle } = await openWithController([ADA]);
    const [first] = FakeEventSource.instances;
    first.onerror!();
    first.readyState = 1;
    // Its open reads as a reconnect: the editor joins again, which replaces
    // this stream and aborts the first join.
    first.onopen!();
    const [, second] = FakeEventSource.instances;
    expect(first.closed).toBe(true);
    second.readyState = 1;
    second.onopen!();
    await settle();
    const sent = joinRequests(requests);
    expect(sent.at(-1)!.options.signal!.aborted).toBe(false);
    expect(sent.slice(0, -1).every((r) => r.options.signal!.aborted)).toBe(
      true,
    );
    expect(controller.members.value.map((member) => member.sessionId)).toEqual([
      "s1",
    ]);
    expect(controller.connection.value).toBe("connected");
    controller.destroy();
  });

  it("aborts a replaced stream's /join, so its late answer can't mark a dead stream connected", async () => {
    // The first /join never answers on its own; a reconnect replaces it.
    const { controller, errors, requests, settle } = await openWithController(
      [ADA],
      (index) => (index === 0 ? new Promise(() => {}) : joined()),
    );
    const [first] = FakeEventSource.instances;
    first.readyState = 1;
    first.onopen!();
    await settle();
    first.readyState = 0;
    first.onerror!();
    first.readyState = 1;
    first.onopen!();
    const [, second] = FakeEventSource.instances;
    second.readyState = FakeEventSource.CLOSED;
    second.onerror!();
    await settle();
    expect(joinRequests(requests)[0].options.signal!.aborted).toBe(true);
    expect(controller.connection.value).toBe("offline");
    expect(errors.map((error) => error.message)).toEqual([
      "The event stream closed.",
    ]);
    controller.destroy();
  });

  it("goes offline and closes the stream when a reconnect's /join fails", async () => {
    const { controller, errors, settle } = await openWithController(
      [ADA],
      (index) =>
        index === 0
          ? joined()
          : { status: 500, body: { message: "The backend failed." } },
    );
    const [first] = FakeEventSource.instances;
    first.readyState = 1;
    first.onopen!();
    await settle();
    expect(controller.connection.value).toBe("connected");
    first.readyState = 0;
    first.onerror!();
    first.readyState = 1;
    first.onopen!();
    const [, second] = FakeEventSource.instances;
    second.readyState = 1;
    second.onopen!();
    await settle();
    expect(second.closed).toBe(true);
    expect(controller.connection.value).toBe("offline");
    expect(errors.map((error) => error.message)).toEqual([
      "The backend failed.",
    ]);
    controller.destroy();
  });

  it("closes the stream when a successful /join body can't be decoded", async () => {
    const { collaboration } = await mount(() => ({
      status: 200,
      json: async () => {
        throw new SyntaxError("Unexpected end of JSON input");
      },
    }));
    const joining = joinOpen(collaboration, "tpl_123", session(), handlers());
    await expect(joining).rejects.toThrow("Unexpected end of JSON input");
    expect(FakeEventSource.instances[0].closed).toBe(true);
  });

  it("leaves an open stream of another template to its own leave", async () => {
    const { collaboration } = await mount(() => ({
      status: 200,
      body: { revision: 4, locks: [], members: [] },
    }));
    const a = await joinOpen(collaboration, "tpl_a", session(), handlers());
    await joinOpen(collaboration, "tpl_b", session(), handlers());
    const [streamA, streamB] = FakeEventSource.instances;
    expect(streamA.closed).toBe(false);
    a.leave();
    expect(streamA.closed).toBe(true);
    expect(streamB.closed).toBe(false);
  });

  it("replaces the subscription when the editor joins the same template again", async () => {
    const { collaboration } = await mount(() => ({
      status: 200,
      body: { revision: 4, locks: [], members: [] },
    }));
    await joinOpen(collaboration, "tpl_123", session(), handlers());
    await joinOpen(collaboration, "tpl_123", session(), handlers());
    expect(FakeEventSource.instances.map((events) => events.closed)).toEqual([
      true,
      false,
    ]);
  });

  it("sends the session id with every request, JSON bodies and the locale with locks", async () => {
    const { collaboration, requests } = await mount(() => ok());
    await joinOpen(collaboration, "tpl_123", session(), handlers());
    requests.length = 0;
    const batch = {
      batchId: "b",
      baseRevision: 4,
      schemaVersion: 1,
      origin: "edit",
      ops: [],
    };
    await collaboration.submit("tpl_123", batch);
    await collaboration.operationsAfter("tpl_123", 4);
    await collaboration.locks.acquire({ templateId: "tpl_123", blockId: "b1", locale: "de" });
    await collaboration.locks.acquire({ templateId: "tpl_123", blockId: "b1" });
    await collaboration.locks.renew({ templateId: "tpl_123", blockId: "b1", locale: "de" });
    await collaboration.locks.renew({ templateId: "tpl_123", blockId: "b1" });
    await collaboration.locks.release({ templateId: "tpl_123", blockId: "b1", locale: "de" });
    expect(
      requests.map(({ url, options }) => [
        options.method ?? "GET",
        url,
        (options.headers as Record<string, string>)["X-Session-Id"],
        (options.headers as Record<string, string>)["Content-Type"],
        options.body,
      ]),
    ).toEqual([
      [
        "POST",
        "/api/templates/tpl_123/operations",
        "s1",
        "application/json",
        JSON.stringify(batch),
      ],
      [
        "GET",
        "/api/templates/tpl_123/operations?after=4",
        "s1",
        "application/json",
        undefined,
      ],
      [
        "POST",
        "/api/templates/tpl_123/locks",
        "s1",
        "application/json",
        '{"blockId":"b1","locale":"de"}',
      ],
      [
        "POST",
        "/api/templates/tpl_123/locks",
        "s1",
        "application/json",
        '{"blockId":"b1","locale":null}',
      ],
      [
        "PUT",
        "/api/templates/tpl_123/locks/b1?locale=de",
        "s1",
        "application/json",
        undefined,
      ],
      [
        "PUT",
        "/api/templates/tpl_123/locks/b1",
        "s1",
        "application/json",
        undefined,
      ],
      [
        "DELETE",
        "/api/templates/tpl_123/locks/b1?locale=de",
        "s1",
        undefined,
        undefined,
      ],
    ]);
    expect(requests.at(-1)!.options.keepalive).toBe(true);
  });

  it("rejects a refused request with its status, code and holder", async () => {
    const holder = { sessionId: "s2", name: "Grace" };
    const { collaboration } = await mount((url) =>
      url.endsWith("/locks")
        ? { status: 409, body: { code: "block_locked", holder, message: "Held" } }
        : { status: 502, body: {} },
    );
    await expect(
      collaboration.locks.acquire({ templateId: "tpl_123", blockId: "b1", locale: null }),
    ).rejects.toMatchObject({
      message: "Held",
      statusCode: 409,
      code: "block_locked",
      holder,
    });
    const failure = await collaboration
      .submit("tpl_123", {
        batchId: "b",
        baseRevision: 0,
        schemaVersion: 1,
        origin: "edit",
        ops: [],
      })
      .catch((error: Error) => error);
    expect(failure).toMatchObject({ message: "HTTP 502", statusCode: 502 });
  });
});

describe("the template migration sample", () => {
  it("migrates JSON stored before 1.0 and refuses a newer version", async () => {
    const result = await runSnippet(
      "migrate-template.ts",
      "content, from, migrated, refused",
      async () => undefined,
      {},
    );
    expect(result.from).toBe(0);
    expect(result.migrated).toBe(true);
    expect(result.content).toEqual({
      schemaVersion: 1,
      blocks: [{ id: "p1", type: "paragraph", content: "<p>Hi</p>" }],
      settings: { width: 600, locale: "en" },
    });
    expect(result.refused).toBe("schema_version_unsupported");
  });
});
