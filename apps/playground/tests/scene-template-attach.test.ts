import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplateContent } from "@templatical/types";

/**
 * How `mountScene` attaches a template after `init()`: a share keeps the
 * content it opened with, and returning to a storage setup resumes the
 * template saved there instead of creating it again.
 */

const calls = vi.hoisted(() => ({
  init: [] as Array<{ content?: unknown }>,
  load: [] as string[],
  create: [] as Array<{ name?: string }>,
}));

const SHARED = vi.hoisted(
  () =>
    ({
      blocks: [{ id: "shared-1", type: "paragraph", content: "<p>Shared</p>" }],
      settings: { width: 600 },
    }) as unknown as TemplateContent,
);

vi.mock("@templatical/editor", () => ({
  init: async (config: { content?: unknown }) => {
    calls.init.push(config);
    return {
      load: async (id: string) => {
        calls.load.push(id);
      },
      create: async (input: { name?: string }) => {
        calls.create.push(input);
      },
      setMergeTags: () => {},
    };
  },
  unmount: () => {},
}));

vi.mock("../src/host/share", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/host/share")>()),
  fetchShare: async (id: string) => ({
    id,
    content: SHARED,
    createdAt: "2026-01-01T00:00:00Z",
  }),
}));

const memory = new Map<string, string>();

beforeEach(() => {
  calls.init.length = 0;
  calls.load.length = 0;
  calls.create.length = 0;
  memory.clear();
  vi.stubGlobal("window", { location: { search: "" } });
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
    removeItem: (key: string) => void memory.delete(key),
  });
});

afterEach(() => vi.unstubAllGlobals());

async function mount(sceneId: string, search = ""): Promise<void> {
  const { mountScene } = await import("../src/host/useSceneInit");
  const { getScene } = await import("../src/scenes");
  const scene = getScene(sceneId)!;
  await mountScene(scene, {} as HTMLElement, {
    search: new URLSearchParams(search),
  });
}

describe("a shared link", () => {
  it("keeps the shared content on a setup that loads a collaboration template", async () => {
    await mount("collaboration", "s=abc123");

    expect(calls.init[0].content).toBe(SHARED);
    expect(calls.load).toEqual([]);
  });

  it("creates the shared content as its own template where the store allows", async () => {
    memory.set(
      "templatical:template:templates",
      JSON.stringify({ id: "templates", content: { blocks: [] } }),
    );

    await mount("templates", "s=abc123");

    expect(calls.init[0].content).toBe(SHARED);
    expect(calls.load).toEqual([]);
    expect(calls.create).toEqual([{ name: "Templates" }]);
  });
});

describe("returning to a storage setup", () => {
  it("creates the template on the first visit", async () => {
    await mount("templates");

    expect(calls.create).toEqual([{ name: "Templates" }]);
    expect(calls.load).toEqual([]);
  });

  it("loads the template already saved there instead of creating it again", async () => {
    memory.set(
      "templatical:template:comments",
      JSON.stringify({ id: "comments", content: { blocks: [] } }),
    );

    await mount("comments");

    expect(calls.load).toEqual(["comments"]);
    expect(calls.create).toEqual([]);
  });
});

describe("blocked storage", () => {
  it("still returns a usable editor when reading the store throws", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("SecurityError: storage is blocked");
      },
      setItem: () => {
        throw new Error("SecurityError: storage is blocked");
      },
      removeItem: () => {},
    });
    const { mountScene } = await import("../src/host/useSceneInit");
    const { getScene } = await import("../src/scenes");

    const editor = await mountScene(getScene("templates")!, {} as HTMLElement, {
      search: new URLSearchParams(),
    });

    expect(typeof editor.setMergeTags).toBe("function");
    expect(calls.init).toHaveLength(1);
    expect(calls.load).toEqual([]);
  });
});
