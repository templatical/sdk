import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CURRENT_SCHEMA_VERSION,
  createDefaultTemplateContent,
  createParagraphBlock,
  type Template,
  type TemplateContent,
  type TemplatesProvider,
} from "@templatical/types";
import { useEditor, useHistory, useHistoryInterceptor } from "../src";

function content(text: string): TemplateContent {
  const result = createDefaultTemplateContent();
  result.blocks = [
    createParagraphBlock({ id: "paragraph", content: `<p>${text}</p>` }),
  ];
  return result;
}

function template(id: string, text: string): Template {
  return { id, name: id, content: content(text) };
}

function open(provider: TemplatesProvider) {
  const editor = useEditor({ content: content("draft"), templates: provider });
  const history = useHistory({
    content: editor.content,
    setContent: editor.setContent,
  });
  useHistoryInterceptor(editor, history);
  const text = () =>
    (editor.content.value.blocks[0] as ReturnType<typeof createParagraphBlock>)
      .content;
  const edit = (value: string) =>
    editor.updateBlock("paragraph", { content: `<p>${value}</p>` });
  return { editor, history, text, edit };
}

function provider(
  overrides: Partial<TemplatesProvider> = {},
): TemplatesProvider {
  return {
    load: vi.fn(async (id: string) => template(id, id === "x" ? "X1" : "Y1")),
    create: vi.fn(async (input) => ({
      id: "new",
      name: input.name ?? "new",
      content: input.content,
    })),
    save: vi.fn(async (id, patch) => ({
      id,
      name: patch.name ?? id,
      content: patch.content!,
    })),
    ...overrides,
  };
}

afterEach(() => vi.useRealTimers());

describe("headless history after document replacement", () => {
  it("load clears X history so undo cannot save X content into Y", async () => {
    const storage = provider();
    const { editor, history, text, edit } = open(storage);
    await editor.load("x");
    edit("X2");
    expect(history.canUndo.value).toBe(true);

    await editor.load("y");
    expect(editor.state.template?.id).toBe("y");
    expect(text()).toBe("<p>Y1</p>");
    expect(history.canUndo.value).toBe(false);
    expect(history.canRedo.value).toBe(false);
    history.undo();
    expect(text()).toBe("<p>Y1</p>");
    await editor.save();
    expect(storage.save).toHaveBeenCalledWith("y", {
      name: "y",
      content: editor.content.value,
    });
    expect(
      (
        vi.mocked(storage.save as Exclude<TemplatesProvider["save"], false>)
          .mock.calls[0][1].content!.blocks[0] as ReturnType<
          typeof createParagraphBlock
        >
      ).content,
    ).toBe("<p>Y1</p>");
  });

  it("create with content clears stale snapshots of the previous document", async () => {
    const { editor, history, text, edit } = open(provider());
    edit("A1");
    edit("A2");
    expect(history.canUndo.value).toBe(true);

    await editor.create({ content: content("B1") });
    expect(text()).toBe("<p>B1</p>");
    expect(history.canUndo.value).toBe(false);
    expect(history.canRedo.value).toBe(false);
    history.undo();
    expect(text()).toBe("<p>B1</p>");
  });

  it("create without input keeps the current edit undoable, then a content replacement clears it", async () => {
    const { editor, history, text, edit } = open(provider());
    edit("draft edit");
    await editor.create();
    expect(history.canUndo.value).toBe(true);
    history.undo();
    expect(text()).toBe("<p>draft</p>");
    history.redo();
    expect(text()).toBe("<p>draft edit</p>");

    await editor.create({ content: content("replacement") });
    expect(history.canUndo.value).toBe(false);
    expect(history.canRedo.value).toBe(false);
  });

  it("create with only a name keeps the edit undoable, then a content replacement clears it", async () => {
    const { editor, history, text, edit } = open(provider());
    edit("draft edit");
    await editor.create({ name: "Copy" });
    expect(history.canUndo.value).toBe(true);
    history.undo();
    expect(text()).toBe("<p>draft</p>");
    history.redo();
    expect(text()).toBe("<p>draft edit</p>");

    await editor.create({ content: content("replacement") });
    expect(history.canUndo.value).toBe(false);
    expect(history.canRedo.value).toBe(false);
  });

  it("load clears a pending typing debounce before it can leave an old snapshot", async () => {
    vi.useFakeTimers();
    const { editor, history, text, edit } = open(provider());
    edit("typing");
    expect(history.canUndo.value).toBe(true);

    await editor.load("y");
    await vi.advanceTimersByTimeAsync(301);
    expect(text()).toBe("<p>Y1</p>");
    expect(history.canUndo.value).toBe(false);
    expect(history.canRedo.value).toBe(false);
    history.undo();
    expect(text()).toBe("<p>Y1</p>");
  });

  it("a refused load keeps history until a later applied load clears it", async () => {
    const { editor, history, text, edit } = open(provider());
    edit("draft edit");
    const result = await editor.load("y", () => false);
    expect(result.id).toBe("y");
    expect(text()).toBe("<p>draft edit</p>");
    expect(history.canUndo.value).toBe(true);
    history.undo();
    expect(text()).toBe("<p>draft</p>");
    expect(history.canRedo.value).toBe(true);
    history.redo();
    expect(text()).toBe("<p>draft edit</p>");
    history.undo();
    expect(history.canRedo.value).toBe(true);

    await editor.load("y", () => true);
    expect(text()).toBe("<p>Y1</p>");
    expect(history.canUndo.value).toBe(false);
    expect(history.canRedo.value).toBe(false);
  });

  it("a refused create with content leaves the open document, its edit and its history", async () => {
    const storage = provider({
      create: vi.fn().mockRejectedValue(new Error("offline")),
    });
    const { editor, history, text, edit } = open(storage);
    await editor.load("x");
    edit("X2");

    await expect(editor.create({ content: content("B1") })).rejects.toThrow(
      "offline",
    );
    expect(editor.state.template?.id).toBe("x");
    expect(text()).toBe("<p>X2</p>");
    expect(editor.state.isDirty).toBe(true);
    expect(history.canUndo.value).toBe(true);

    await editor.save();
    expect(storage.save).toHaveBeenCalledWith("x", {
      name: "x",
      content: content("X2"),
    });
  });

  it("a save while create with content runs writes the open document", async () => {
    let answer!: () => void;
    const storage = provider({
      create: (input) =>
        new Promise((resolve) => {
          answer = () => resolve({ id: "new", content: input.content });
        }),
    });
    const { editor, history, text, edit } = open(storage);
    await editor.load("x");
    edit("X2");

    const creating = editor.create({ content: content("B1") });
    await editor.save();
    expect(storage.save).toHaveBeenCalledWith("x", {
      name: "x",
      content: content("X2"),
    });
    edit("X3");
    answer();
    await creating;

    expect(editor.state.template?.id).toBe("new");
    expect(text()).toBe("<p>B1</p>");
    expect(editor.state.isDirty).toBe(false);
    expect(history.canUndo.value).toBe(false);
  });

  it.each<[string, (input: { content?: TemplateContent }) => void]>([
    ["reassigned", (input) => (input.content = content("B2"))],
    ["deleted", (input) => delete input.content],
    ["edited in place", (input) => (input.content!.blocks = [])],
  ])(
    "create keeps the content the provider was given when input.content is %s meanwhile",
    async (_, change) => {
      let answer!: () => void;
      const create = vi.fn(
        (input: { content: TemplateContent }) =>
          new Promise<Template>((resolve) => {
            answer = () => resolve({ id: "new", content: input.content });
          }),
      );
      const { editor, text } = open(provider({ create }));
      await editor.load("x");

      const input: { content?: TemplateContent } = { content: content("B1") };
      const creating = editor.create(input);
      change(input);
      answer();
      await creating;

      expect(create).toHaveBeenCalledWith({ content: content("B1") });
      expect(editor.state.template?.id).toBe("new");
      expect(text()).toBe("<p>B1</p>");
      expect(editor.state.isDirty).toBe(false);
    },
  );

  it("create with the editor's own content drops an edit made meanwhile", async () => {
    let answer!: () => void;
    let stored = "";
    const { editor, text, edit } = open(
      provider({
        create: (input) =>
          new Promise((resolve) => {
            stored = JSON.stringify(input.content);
            answer = () => resolve({ id: "new", content: JSON.parse(stored) });
          }),
      }),
    );
    await editor.load("x");

    const creating = editor.create({ content: editor.content.value });
    edit("X2");
    answer();
    await creating;

    expect(text()).toBe("<p>X1</p>");
    expect(JSON.stringify(editor.content.value)).toBe(stored);
    expect(editor.state.isDirty).toBe(false);
  });

  it("create with content that cannot be cloned leaves a running load alone", async () => {
    const storage = provider();
    const { editor, text } = open(storage);
    const loading = editor.load("x");

    const broken = { ...content("B1"), custom: 1n };
    await expect(editor.create({ content: broken })).rejects.toThrow(TypeError);
    expect(storage.create).not.toHaveBeenCalled();

    await loading;
    expect(editor.state.isLoading).toBe(false);
    expect(text()).toBe("<p>X1</p>");
  });

  it("create with content stored before 1.0 sends and opens the migrated content", async () => {
    const storage = provider();
    const { editor, text } = open(storage);
    const legacy: Partial<TemplateContent> = content("L1");
    delete legacy.schemaVersion;

    await editor.create({ content: legacy as TemplateContent });

    const sent = vi.mocked(
      storage.create as Exclude<TemplatesProvider["create"], false>,
    ).mock.calls[0][0];
    expect(sent.content.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(editor.content.value.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(text()).toBe("<p>L1</p>");
    expect("schemaVersion" in legacy).toBe(false);
  });

  it("create with content from a newer schema reports it and leaves the open document", async () => {
    const onError = vi.fn();
    const storage = provider();
    const editor = useEditor({
      content: content("draft"),
      templates: storage,
      onError,
    });
    const newer = {
      ...content("N1"),
      schemaVersion: CURRENT_SCHEMA_VERSION + 1,
    };

    await expect(editor.create({ content: newer })).rejects.toMatchObject({
      code: "schema_version_unsupported",
    });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toMatchObject({
      code: "schema_version_unsupported",
    });
    expect(storage.create).not.toHaveBeenCalled();
    expect(editor.state.isLoading).toBe(false);
    expect(
      (
        editor.content.value.blocks[0] as ReturnType<
          typeof createParagraphBlock
        >
      ).content,
    ).toBe("<p>draft</p>");
  });
});

/** A provider call that answers only when the test says so. */
function pending<T>() {
  let settle!: (value: T) => void;
  let fail!: (error: Error) => void;
  const promise = new Promise<T>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  return { promise, settle, fail };
}

function overlapping() {
  const loads = new Map<string, ReturnType<typeof pending<Template>>>();
  const creates: ReturnType<typeof pending<Template>>[] = [];
  const created: TemplateContent[] = [];
  const onLoaded = vi.fn();
  const onCreated = vi.fn();
  const storage = provider({
    load: vi.fn((id: string) => {
      const call = pending<Template>();
      loads.set(id, call);
      return call.promise;
    }),
    create: vi.fn((input) => {
      const call = pending<Template>();
      creates.push(call);
      created.push(input.content);
      return call.promise;
    }),
    onLoaded,
    onCreated,
  });
  const opened = open(storage);
  const answerLoad = (id: string) =>
    loads.get(id)!.settle(template(id, id === "x" ? "X1" : "Y1"));
  const answerCreate = (index = 0) =>
    creates[index].settle({ id: "new", name: "new", content: created[index] });
  return {
    ...opened,
    storage,
    loads,
    creates,
    onLoaded,
    onCreated,
    answerLoad,
    answerCreate,
  };
}

describe("overlapping create and load", () => {
  it("a create without content that answers after a newer load leaves the loaded template", async () => {
    const { editor, storage, text, onCreated, answerLoad, answerCreate } =
      overlapping();
    const creating = editor.create();
    const loading = editor.load("y");
    answerLoad("y");
    await loading;
    const version = editor.loadVersion.value;
    answerCreate();

    expect((await creating).id).toBe("new");
    expect(onCreated).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: "new" }),
    );
    expect(editor.state.template?.id).toBe("y");
    expect(text()).toBe("<p>Y1</p>");
    expect(editor.state.isDirty).toBe(false);
    expect(editor.state.isLoading).toBe(false);
    expect(editor.loadVersion.value).toBe(version);

    await editor.save();
    expect(storage.save).toHaveBeenCalledExactlyOnceWith("y", {
      name: "y",
      content: content("Y1"),
    });
  });

  it("a create without content that answers before a newer load is replaced by it", async () => {
    const { editor, text, answerLoad, answerCreate } = overlapping();
    const creating = editor.create();
    const loading = editor.load("y");
    answerCreate();
    await creating;
    expect(editor.state.template?.id).toBe("new");
    expect(editor.state.isLoading).toBe(true);

    answerLoad("y");
    await loading;
    expect(editor.state.template?.id).toBe("y");
    expect(text()).toBe("<p>Y1</p>");
    expect(editor.state.isLoading).toBe(false);
  });

  it("a newer create without content stays unattached when an older load replaced its content first", async () => {
    const { editor, storage, text, onCreated, answerLoad, answerCreate } =
      overlapping();
    const loading = editor.load("y");
    const creating = editor.create();
    expect(storage.create).toHaveBeenCalledWith({ content: content("draft") });
    answerLoad("y");
    await loading;
    const version = editor.loadVersion.value;
    answerCreate();

    expect((await creating).content).toEqual(content("draft"));
    expect(onCreated).toHaveBeenCalledOnce();
    expect(editor.state.template?.id).toBe("y");
    expect(text()).toBe("<p>Y1</p>");
    expect(editor.loadVersion.value).toBe(version);
    expect(editor.state.isLoading).toBe(false);
  });

  it("a newer create without content still attaches after an older load it outran", async () => {
    const { editor, text, answerLoad, answerCreate } = overlapping();
    const loading = editor.load("y");
    const creating = editor.create();
    answerCreate();
    await creating;
    answerLoad("y");
    await loading;

    expect(editor.state.template?.id).toBe("new");
    expect(text()).toBe("<p>draft</p>");
  });

  it("a create with content that answers after a newer load leaves the loaded template", async () => {
    const { editor, text, onCreated, answerLoad, answerCreate } = overlapping();
    const creating = editor.create({ content: content("B1") });
    const loading = editor.load("y");
    answerLoad("y");
    await loading;
    answerCreate();

    expect((await creating).content).toEqual(content("B1"));
    expect(onCreated).toHaveBeenCalledOnce();
    expect(editor.state.template?.id).toBe("y");
    expect(text()).toBe("<p>Y1</p>");
    expect(editor.state.isDirty).toBe(false);
  });

  it("a load that answers after a newer create with content leaves the created template", async () => {
    const { editor, text, onLoaded, answerLoad, answerCreate } = overlapping();
    const loading = editor.load("y");
    const creating = editor.create({ content: content("B1") });
    answerCreate();
    await creating;
    answerLoad("y");

    expect((await loading).id).toBe("y");
    expect(onLoaded).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: "y" }),
    );
    expect(editor.state.template?.id).toBe("new");
    expect(text()).toBe("<p>B1</p>");
    expect(editor.state.isDirty).toBe(false);
    expect(editor.state.isLoading).toBe(false);
  });

  it("a load that answers after a newer load leaves the newer template", async () => {
    const { editor, text, onLoaded, answerLoad } = overlapping();
    const loadingX = editor.load("x");
    const loadingY = editor.load("y");
    answerLoad("y");
    await loadingY;
    const version = editor.loadVersion.value;
    answerLoad("x");

    expect((await loadingX).id).toBe("x");
    expect(onLoaded.mock.calls.map(([loaded]) => loaded.id)).toEqual([
      "y",
      "x",
    ]);
    expect(editor.state.template?.id).toBe("y");
    expect(text()).toBe("<p>Y1</p>");
    expect(editor.loadVersion.value).toBe(version);
  });

  it.each([
    ["migrated", true],
    ["current", false],
  ])(
    "a superseded load of the same template keeps the open answer's migrated state (%s)",
    async (_label, openIsMigrated) => {
      const answers: ReturnType<typeof pending<Template>>[] = [];
      const { editor } = open(
        provider({
          load: vi.fn(() => {
            const call = pending<Template>();
            answers.push(call);
            return call.promise;
          }),
        }),
      );
      const stored = template("y", "Y1");
      const { schemaVersion: _omitted, ...beforeVersions } = stored.content;
      const old = { ...stored, content: beforeVersions as TemplateContent };
      const older = editor.load("y");
      const newer = editor.load("y");
      answers[1].settle(openIsMigrated ? old : stored);
      await newer;
      answers[0].settle(openIsMigrated ? stored : old);
      await older;

      expect(editor.takeMigratedTemplate("y")).toBe(openIsMigrated);
    },
  );

  it("a superseded load keeps an edit made on the newer template", async () => {
    const { editor, text, edit, answerLoad } = overlapping();
    const loadingX = editor.load("x");
    const loadingY = editor.load("y");
    answerLoad("y");
    await loadingY;
    edit("Y2");
    answerLoad("x");
    await loadingX;

    expect(text()).toBe("<p>Y2</p>");
    expect(editor.state.isDirty).toBe(true);
  });

  it("a superseded guarded load ends as refused, without consulting its guard", async () => {
    const { editor, onLoaded, answerLoad } = overlapping();
    const shouldApply = vi.fn(() => true);
    const loadingX = editor.load("x", shouldApply);
    const loadingY = editor.load("y");
    answerLoad("y");
    await loadingY;
    answerLoad("x");

    expect((await loadingX).id).toBe("x");
    expect(shouldApply).not.toHaveBeenCalled();
    expect(onLoaded.mock.calls.map(([loaded]) => loaded.id)).toEqual(["y"]);
    expect(editor.state.template?.id).toBe("y");
  });

  it("an older create still applies when the newer load fails", async () => {
    const { editor, text, loads, answerCreate } = overlapping();
    const creating = editor.create({ content: content("B1") });
    const loading = editor.load("y");
    loads.get("y")!.fail(new Error("offline"));
    await expect(loading).rejects.toThrow("offline");
    answerCreate();
    await creating;

    expect(editor.state.template?.id).toBe("new");
    expect(text()).toBe("<p>B1</p>");
    expect(editor.state.isLoading).toBe(false);
  });
});
