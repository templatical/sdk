import { describe, expect, it, vi } from "vitest";
import type {
  Template,
  TemplateContent,
  TemplatePatch,
  TemplatesProvider,
} from "@templatical/types";
import { withCollaborativeSave } from "../src/utils/withCollaborativeSave";

const STORED = {
  blocks: [],
  settings: { width: 600 },
} as unknown as TemplateContent;
const ON_CANVAS = {
  blocks: [{ id: "t1", type: "title", content: "Hi" }],
  settings: { width: 600 },
} as unknown as TemplateContent;

type Save = (id: string, patch: TemplatePatch) => Promise<Template>;
type Create = (input: {
  name?: string;
  content: TemplateContent;
}) => Promise<Template>;

function setup() {
  const order: string[] = [];
  const provider = {
    load: vi.fn(async (id: string): Promise<Template> => ({
      id,
      name: "Welcome",
      content: STORED,
    })),
    create: vi.fn(async (input: { name?: string }): Promise<Template> => ({
      id: "tpl-2",
      name: input.name,
      content: STORED,
    })),
    save: vi.fn(async (id: string, patch: TemplatePatch): Promise<Template> => {
      order.push("save");
      return { id, name: patch.name, content: STORED };
    }),
  };
  const collaboration = {
    settle: vi.fn(async () => {
      order.push("settle");
    }),
  };
  let open: Template | null = null;
  const wrapped = withCollaborativeSave(
    provider as unknown as TemplatesProvider,
    collaboration,
    () => open,
  );
  return {
    provider,
    collaboration,
    order,
    load: (id: string) => wrapped.load(id),
    create: wrapped.create as Create,
    save: wrapped.save as Save,
    setOpen: (template: Template | null) => {
      open = template;
    },
  };
}

describe("withCollaborativeSave", () => {
  it("preserves class provider methods and their receiver", async () => {
    class ClassProvider implements TemplatesProvider {
      #name = "Original";
      readonly sourceKind = "class-backed";
      async load(id: string): Promise<Template> {
        return { id, name: this.#name, content: STORED };
      }
      async create(input: {
        name?: string;
        content: TemplateContent;
      }): Promise<Template> {
        this.#name = input.name ?? "Original";
        return { id: "tpl-2", name: this.#name, content: input.content };
      }
      async save(id: string, patch: TemplatePatch): Promise<Template> {
        this.#name = patch.name ?? this.#name;
        return { id, name: this.#name, content: STORED };
      }
      currentName(): string {
        return this.#name;
      }
    }
    const provider = new ClassProvider();
    const wrapped = withCollaborativeSave(
      provider,
      { settle: async () => {} },
      () => null,
    );
    const created = await (
      wrapped.create as Exclude<TemplatesProvider["create"], false>
    )({ name: "Draft", content: STORED });
    expect(created.name).toBe("Draft");
    expect(await wrapped.load("tpl-2")).toMatchObject({ name: "Draft" });
    const saved = await (
      wrapped.save as Exclude<TemplatesProvider["save"], false>
    )("tpl-2", { name: "Published" });
    expect(saved.name).toBe("Published");
    expect((wrapped as ClassProvider).currentName()).toBe("Published");
    expect((wrapped as ClassProvider).sourceKind).toBe("class-backed");
  });

  it("wraps a frozen provider and keeps its other members visible", async () => {
    const provider = Object.freeze({
      load: async (id: string): Promise<Template> => ({
        id,
        name: "Stored",
        content: STORED,
      }),
      create: false as const,
      save: async (id: string, patch: TemplatePatch): Promise<Template> => ({
        id,
        name: patch.name,
        content: STORED,
      }),
      autoSave: true,
    });
    const wrapped = withCollaborativeSave(
      provider,
      { settle: async () => {} },
      () => null,
    );

    expect(await wrapped.load("tpl-1")).toMatchObject({ name: "Stored" });
    expect(wrapped.create).toBe(false);
    const saved = await (
      wrapped.save as Exclude<TemplatesProvider["save"], false>
    )("tpl-1", { name: "Renamed" });
    expect(saved.name).toBe("Renamed");
    expect(wrapped.autoSave).toBe(true);
    expect("autoSave" in wrapped).toBe(true);
    expect(Object.getOwnPropertyDescriptor(wrapped, "missing")).toBeUndefined();
    expect("missing" in wrapped).toBe(false);
    expect(Object.keys({ ...wrapped }).sort()).toEqual([
      "autoSave",
      "create",
      "load",
      "save",
    ]);
  });

  it("waits for the batches, then answers with what is open and sends nothing", async () => {
    const s = setup();
    const loaded = await s.load("tpl-1");
    const current = { ...loaded, content: ON_CANVAS };
    s.setOpen(current);

    const saved = await s.save("tpl-1", {
      name: "Welcome",
      content: ON_CANVAS,
    });

    expect(s.order).toEqual(["settle"]);
    expect(s.provider.save).not.toHaveBeenCalled();
    expect(saved).toBe(current);
  });

  it("sends only a new name, after the batches settle", async () => {
    const s = setup();
    s.setOpen(await s.load("tpl-1"));

    const saved = await s.save("tpl-1", {
      name: "Spring sale",
      content: ON_CANVAS,
    });

    expect(s.order).toEqual(["settle", "save"]);
    expect(s.provider.save).toHaveBeenCalledWith("tpl-1", {
      name: "Spring sale",
    });
    expect(saved.name).toBe("Spring sale");
  });

  it("remembers a saved name, so saving it again sends nothing", async () => {
    const s = setup();
    s.setOpen(await s.load("tpl-1"));
    await s.save("tpl-1", { name: "Spring sale", content: ON_CANVAS });

    await s.save("tpl-1", { name: "Spring sale", content: ON_CANVAS });

    expect(s.provider.save).toHaveBeenCalledTimes(1);
  });

  it("remembers the name a template was created with", async () => {
    const s = setup();
    s.setOpen(await s.create({ name: "Draft", content: STORED }));

    await s.save("tpl-2", { name: "Draft", content: ON_CANVAS });

    expect(s.provider.save).not.toHaveBeenCalled();
  });

  it("keeps the newer load's name when an older load of the same template answers last", async () => {
    const s = setup();
    const answers: ((template: Template) => void)[] = [];
    s.provider.load.mockImplementation(
      () => new Promise<Template>((resolve) => answers.push(resolve)),
    );
    const older = s.load("tpl-1");
    const newer = s.load("tpl-1");
    answers[1]({ id: "tpl-1", name: "Renamed", content: STORED });
    s.setOpen(await newer);
    answers[0]({ id: "tpl-1", name: "Welcome", content: STORED });
    await older;

    await s.save("tpl-1", { name: "Welcome", content: ON_CANVAS });

    expect(s.provider.save).toHaveBeenCalledExactlyOnceWith("tpl-1", {
      name: "Welcome",
    });
  });

  it("sends a rename again when a save answers after a newer load read the old name", async () => {
    const s = setup();
    s.setOpen(await s.load("tpl-1"));
    let commit!: (template: Template) => void;
    s.provider.save.mockImplementationOnce(
      () => new Promise<Template>((resolve) => (commit = resolve)),
    );
    const saving = s.save("tpl-1", { name: "Renamed", content: ON_CANVAS });
    await vi.waitFor(() => expect(s.provider.save).toHaveBeenCalledOnce());
    s.setOpen(await s.load("tpl-1"));
    commit({ id: "tpl-1", name: "Renamed", content: STORED });
    await saving;

    await s.save("tpl-1", { name: "Welcome", content: ON_CANVAS });

    expect(s.provider.save).toHaveBeenLastCalledWith("tpl-1", {
      name: "Welcome",
    });
  });

  it("answers with the stored template when another one was opened meanwhile", async () => {
    const s = setup();
    s.setOpen({ id: "tpl-9", content: STORED });

    const saved = await s.save("tpl-1", { content: ON_CANVAS });

    expect(s.provider.save).not.toHaveBeenCalled();
    expect(s.provider.load).toHaveBeenCalledWith("tpl-1");
    expect(saved).toEqual({ id: "tpl-1", name: "Welcome", content: STORED });
  });

  it("passes a failed settle on and saves nothing", async () => {
    const s = setup();
    s.collaboration.settle.mockRejectedValueOnce(new Error("offline"));

    await expect(
      s.save("tpl-1", { name: "x", content: ON_CANVAS }),
    ).rejects.toThrow("offline");
    expect(s.provider.save).not.toHaveBeenCalled();
  });

  it("returns a provider that can't save unchanged", () => {
    const provider = {
      load: vi.fn(),
      create: false,
      save: false,
    } as unknown as TemplatesProvider;

    expect(
      withCollaborativeSave(provider, { settle: vi.fn() }, () => null),
    ).toBe(provider);
  });
});
