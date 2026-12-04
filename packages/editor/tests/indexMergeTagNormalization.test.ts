// @vitest-environment happy-dom
//
// The entry-level half of merge-tag normalization: every way consumer content
// reaches the editor must go through the normalizer, not just `init()`.
//
// `h` captures the props
// handed to `Editor.vue`, so `config.content` can be inspected at the moment of
// mount, and the component instance is set by hand to drive the post-mount
// branches of the returned instance's methods.

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { Ref } from "vue";
import {
  createParagraphBlock,
  createSlotBlock,
  createTitleBlock,
  type ParagraphBlock,
  type Template,
  type TemplateContent,
} from "@templatical/types";

const WRAPPED =
  '<p>Hi <span data-merge-tag="{{first_name}}">First Name</span></p>';
const BARE = "<p>Hi {{first_name}}</p>";

const MERGE_TAGS = {
  tags: [{ label: "First Name", value: "{{first_name}}", sample: "Ada" }],
};

function bareContent(): TemplateContent {
  return {
    blocks: [{ id: "p1", type: "paragraph", content: BARE }],
    settings: {},
  } as unknown as TemplateContent;
}

function firstParagraph(content: TemplateContent): string {
  return (content.blocks[0] as ParagraphBlock).content;
}

const captured: { props: Record<string, unknown> | null } = { props: null };

let initFn: typeof import("../src/index").init;
let readSizeDuringMount = false;
let sizeAtMount: boolean | null = null;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.resetModules();
  captured.props = null;
  readSizeDuringMount = false;
  sizeAtMount = null;

  vi.doMock("vue", async () => {
    const actual = await vi.importActual<typeof import("vue")>("vue");
    return {
      ...actual,
      createApp: vi.fn((options: { setup: () => () => unknown }) => {
        options.setup()();
        return {
          mount: vi.fn(() => {
            if (readSizeDuringMount)
              sizeAtMount = (
                captured.props as { canRenderHtml: () => boolean }
              ).canRenderHtml();
          }),
          unmount: vi.fn(),
        };
      }),
      h: vi.fn((_comp: unknown, props: Record<string, unknown>) => {
        captured.props = props;
        return {};
      }),
    };
  });
  vi.doMock("../src/Editor.vue", () => ({ default: { name: "Editor" } }));
  vi.doMock("../src/i18n", () => ({
    loadTranslations: vi.fn(() => Promise.resolve({})),
  }));
  vi.doMock("../src/composables", () => ({
    useFonts: vi.fn(() => ({
      fonts: { value: [] },
      customFonts: { value: [] },
      defaultFallback: { value: "Arial, sans-serif" },
    })),
  }));
  vi.doMock("../src/utils/toMjml", () => ({
    toMjmlForInstance: vi.fn(() => Promise.resolve("<mjml/>")),
  }));

  const mod = await import("../src/index");
  initFn = mod.init;
});

afterEach(() => {
  document.body.innerHTML = "";
});

function container(): HTMLElement {
  const el = document.createElement("div");
  document.body.appendChild(el);
  return el;
}

/** The `config` object `Editor.vue` was mounted with. */
function mountedConfig(): { content: TemplateContent } {
  return (captured.props as { config: { content: TemplateContent } }).config;
}

/** Drive the post-mount branch by filling the template ref `h` captured. */
function attachInstance(instance: Record<string, unknown>): void {
  (captured.props as unknown as { ref: Ref<unknown> }).ref.value = instance;
}

describe("init() normalizes content on the way in", () => {
  it("converts a bare token in the seeded content before mount", async () => {
    await initFn({
      container: container(),
      content: bareContent(),
      mergeTags: MERGE_TAGS,
    });

    expect(firstParagraph(mountedConfig().content)).toBe(WRAPPED);
  });

  it("leaves a token in an href untouched in the seeded content", async () => {
    const content = {
      blocks: [
        {
          id: "p1",
          type: "paragraph",
          content: '<p><a href="{{first_name}}">x</a></p>',
        },
      ],
      settings: {},
    } as unknown as TemplateContent;

    await initFn({ container: container(), content, mergeTags: MERGE_TAGS });

    expect(firstParagraph(mountedConfig().content)).toBe(
      '<p><a href="{{first_name}}">x</a></p>',
    );
  });

  it("mounts with no content at all without throwing", async () => {
    await initFn({ container: container(), mergeTags: MERGE_TAGS });

    expect(mountedConfig().content).toBeUndefined();
  });
});

describe("init() normalizes and validates layout", () => {
  it("converts a bare token in layout chrome before mount", async () => {
    const layout: TemplateContent = {
      blocks: [createParagraphBlock({ content: BARE }), createSlotBlock()],
      settings: {},
    } as TemplateContent;

    await initFn({
      container: container(),
      layout,
      mergeTags: MERGE_TAGS,
    });

    const mounted = (captured.props as { config: { layout: TemplateContent } })
      .config.layout;
    expect((mounted.blocks[0] as ParagraphBlock).content).toBe(WRAPPED);
    expect(mounted.blocks[1]?.type).toBe("slot");
    expect((layout.blocks[0] as ParagraphBlock).content).toBe(BARE);
  });

  it("rejects a layout with no slot before mount", async () => {
    await expect(
      initFn({
        container: container(),
        layout: {
          blocks: [createTitleBlock({ content: "<p>Header only</p>" })],
          settings: {},
        } as TemplateContent,
      }),
    ).rejects.toThrow(
      "[Templatical] layout: must contain exactly one slot block",
    );
    expect(captured.props).toBeNull();
  });
});

describe("instance.setContent() normalizes its argument", () => {
  it("forwards normalized content to the mounted editor", async () => {
    const instance = await initFn({
      container: container(),
      mergeTags: MERGE_TAGS,
    });
    const setContent = vi.fn();
    attachInstance({ setContent });

    instance.setContent(bareContent());

    expect(firstParagraph(setContent.mock.calls[0][0])).toBe(WRAPPED);
  });

  // `getContent()` falls back to `config.content` before mount, so the
  // write-back has to be normalized too or the two paths disagree.
  it("writes normalized content back to config, visible pre-mount", async () => {
    const instance = await initFn({
      container: container(),
      mergeTags: MERGE_TAGS,
    });

    instance.setContent(bareContent());

    expect(firstParagraph(instance.getContent())).toBe(WRAPPED);
  });

  it("uses tags registered after mount", async () => {
    const instance = await initFn({ container: container() });
    const setContent = vi.fn();
    const setMergeTags = vi.fn();
    attachInstance({ setContent, setMergeTags });
    instance.setMergeTags(MERGE_TAGS.tags);
    instance.setContent(bareContent());
    expect(setMergeTags).toHaveBeenCalledWith(MERGE_TAGS.tags);
    expect(firstParagraph(setContent.mock.calls[0][0])).toBe(WRAPPED);
  });
});

describe("instance.create() normalizes supplied content", () => {
  it("normalizes input.content before it becomes editor state", async () => {
    const instance = await initFn({
      container: container(),
      mergeTags: MERGE_TAGS,
    });
    const create = vi.fn(async (): Promise<Template> => ({
      id: "t1",
      content: bareContent(),
    }));
    attachInstance({ create });

    await instance.create({ name: "New", content: bareContent() });

    expect(firstParagraph(create.mock.calls[0][0].content)).toBe(WRAPPED);
    expect(create.mock.calls[0][0].name).toBe("New");
  });

  it("passes a contentless create through untouched", async () => {
    const instance = await initFn({
      container: container(),
      mergeTags: MERGE_TAGS,
    });
    const create = vi.fn(async (): Promise<Template> => ({
      id: "t1",
      content: bareContent(),
    }));
    attachInstance({ create });

    await instance.create({ name: "New" });

    expect(create.mock.calls[0][0]).toEqual({ name: "New" });
  });

  it("uses tags registered after mount for create content", async () => {
    const instance = await initFn({ container: container() });
    const create = vi.fn(async () => ({ id: "t1", content: bareContent() }));
    attachInstance({ create, setMergeTags: vi.fn() });
    instance.setMergeTags(MERGE_TAGS.tags);
    await instance.create({ content: bareContent() });
    expect(firstParagraph(create.mock.calls[0][0].content)).toBe(WRAPPED);
  });
});

describe("instance.insertBlock() normalizes supplied content", () => {
  it("uses tags registered after mount", async () => {
    const instance = await initFn({ container: container() });
    const insertBlock = vi.fn(() => "p1");
    attachInstance({ insertBlock, setMergeTags: vi.fn() });
    instance.setMergeTags(MERGE_TAGS.tags);
    expect(instance.insertBlock(bareContent().blocks[0])).toBe("p1");
    expect((insertBlock.mock.calls[0][0] as ParagraphBlock).content).toBe(
      WRAPPED,
    );
  });
});

describe("entry HTML size callbacks", () => {
  it("can read renderer availability during the first mount", async () => {
    readSizeDuringMount = true;
    await initFn({
      container: container(),
      render: { toHtml: vi.fn(async () => "<html>ready</html>") },
    });
    expect(sizeAtMount).toBe(true);
  });
  it("passes the configured renderer through the Editor props", async () => {
    const toHtml = vi.fn(async () => "<html>compiled</html>");
    const instance = await initFn({
      container: container(),
      content: bareContent(),
      render: { toHtml },
    });
    const props = captured.props as {
      renderHtml: () => Promise<string>;
      canRenderHtml: () => boolean;
    };

    expect(props.canRenderHtml()).toBe(true);
    await expect(props.renderHtml()).resolves.toBe("<html>compiled</html>");
    expect(toHtml).toHaveBeenCalledWith(
      expect.objectContaining({ content: instance.getContent() }),
    );
    instance.unmount();
  });

  it("reports unavailable compilation when no renderer is configured", async () => {
    const instance = await initFn({ container: container() });
    const props = captured.props as {
      renderHtml: () => Promise<string>;
      canRenderHtml: () => boolean;
    };
    expect(props.canRenderHtml()).toBe(false);
    await expect(props.renderHtml()).rejects.toThrow(
      "toHtml() requires a `render` provider",
    );
    instance.unmount();
  });
});
