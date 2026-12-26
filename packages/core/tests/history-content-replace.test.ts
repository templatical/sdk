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

  it("create with content that answers after a load brings its own content", async () => {
    let answer!: () => void;
    const { editor, text } = open(
      provider({
        create: (input) =>
          new Promise((resolve) => {
            answer = () => resolve({ id: "new", content: input.content });
          }),
      }),
    );
    const creating = editor.create({ content: content("B1") });
    await editor.load("y");
    expect(text()).toBe("<p>Y1</p>");
    answer();
    await creating;

    expect(editor.state.template?.id).toBe("new");
    expect(text()).toBe("<p>B1</p>");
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
