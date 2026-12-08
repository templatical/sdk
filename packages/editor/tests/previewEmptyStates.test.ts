// @vitest-environment happy-dom
import "./dom-stubs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { computed, h, ref } from "vue";
import { VueDraggable } from "vue-draggable-plus";
import { RenderContext, renderBlock } from "@templatical/renderer";
import {
  createDefaultTemplateContent,
  createHtmlBlock,
  createImageBlock,
  createMenuBlock,
  createParagraphBlock,
  createSectionBlock,
  createSocialIconsBlock,
  createSpacerBlock,
  createTableBlock,
  createVideoBlock,
  type Block,
  type SocialIcon,
} from "@templatical/types";
import enTranslations from "../src/i18n/locales/en";
import { EDITOR_KEY, READ_ONLY_SURFACE_KEY, TRANSLATIONS_KEY } from "../src/keys";
import { isEmptyInEmail } from "../src/utils/emptyInEmail";
import ImageBlock from "../src/components/blocks/ImageBlock.vue";
import VideoBlock from "../src/components/blocks/VideoBlock.vue";
import HtmlBlock from "../src/components/blocks/HtmlBlock.vue";
import MenuBlock from "../src/components/blocks/MenuBlock.vue";
import TableBlock from "../src/components/blocks/TableBlock.vue";
import SocialIconsBlock from "../src/components/blocks/SocialIconsBlock.vue";
import SpacerBlock from "../src/components/blocks/SpacerBlock.vue";
import BlockWrapper from "../src/components/blocks/BlockWrapper.vue";
import BlockPreviewCanvas from "../src/components/BlockPreviewCanvas.vue";
import Editor from "../src/Editor.vue";
import { useFonts } from "../src/composables";
import { loadTranslations } from "../src/i18n";
import { mountEditor } from "./helpers/mount";

/**
 * A preview shows the email as it will be sent. A block the renderer skips for
 * its content (an image with no src, a menu with no items) draws nothing in the
 * email, so every preview surface drops it: the editor's preview canvas, the
 * test-email dialog and saved-block previews (`READ_ONLY_SURFACE_KEY`). The
 * empty states stay on the editing canvas, where they are how the block is
 * filled in.
 */

const facebook: SocialIcon = { id: "fb", platform: "facebook", url: "#" };
const blankCustom = {
  id: "c1",
  platform: "custom",
  url: "#",
  imageUrl: "  ",
} as SocialIcon;

describe("isEmptyInEmail matches the renderer", () => {
  const ctx = new RenderContext(600, [], "Arial, sans-serif", true);

  const cases: [string, Block][] = [
    ["image with no src", createImageBlock({ src: "" })],
    ["image with a null src", createImageBlock({ src: null as never })],
    ["image with a src", createImageBlock({ src: "https://x.test/a.png" })],
    ["image with a merge-tag src", createImageBlock({ src: "{{ logo }}" })],
    ["video with no url", createVideoBlock({ url: "" })],
    [
      "video with a YouTube url",
      createVideoBlock({ url: "https://youtu.be/dQw4w9WgXcQ" }),
    ],
    [
      "video with an upper-case YouTube url",
      createVideoBlock({ url: "HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ" }),
    ],
    [
      "video with an upper-case Vimeo url",
      createVideoBlock({ url: "https://VIMEO.COM/123456789" }),
    ],
    [
      "video with a look-alike YouTube host",
      createVideoBlock({ url: "https://notyoutube.com/watch?v=dQw4w9WgXcQ" }),
    ],
    ["video with an unparsable url", createVideoBlock({ url: "https://x.test" })],
    ["video with a merge-tag url", createVideoBlock({ url: "{{ video }}" })],
    [
      "video with a merge-tag url and a thumbnail",
      createVideoBlock({ url: "{{ video }}", thumbnailUrl: "https://x.test/t.png" }),
    ],
    ["html with no content", createHtmlBlock({ content: "" })],
    ["html with content", createHtmlBlock({ content: "<b>hi</b>" })],
    ["blank paragraph", createParagraphBlock({ content: "<p></p>" })],
    ["paragraph with text", createParagraphBlock({ content: "<p>Hi</p>" })],
    ["menu with no items", createMenuBlock({ items: [] })],
    [
      "menu with an item",
      createMenuBlock({
        items: [{ id: "m", text: "Home", url: "#", openInNewTab: false }],
      } as never),
    ],
    ["table with no rows", createTableBlock({ rows: [] })],
    ["table with rows", createTableBlock()],
    ["social with no icons", createSocialIconsBlock({ icons: [] })],
    [
      "social with only a blank custom icon",
      createSocialIconsBlock({ icons: [blankCustom] }),
    ],
    [
      "social with a platform icon",
      createSocialIconsBlock({ icons: [facebook, blankCustom] }),
    ],
    ["spacer", createSpacerBlock()],
  ];

  it.each(cases)("%s", (_name, block) => {
    expect(isEmptyInEmail(block)).toBe(renderBlock(block, ctx) === "");
  });

  it("covers both outcomes", () => {
    const outcomes = cases.map(([, block]) => isEmptyInEmail(block));
    expect(outcomes.filter(Boolean)).toHaveLength(12);
    expect(outcomes.filter((empty) => !empty)).toHaveLength(12);
  });
});

function surface(readOnly: boolean): Record<symbol, unknown> {
  return {
    [READ_ONLY_SURFACE_KEY]: computed(() => readOnly),
    [TRANSLATIONS_KEY]: enTranslations,
  };
}

function mountBlock(
  component: unknown,
  block: Block,
  provides: Record<symbol, unknown>,
): VueWrapper {
  return mountEditor(component as never, {
    props: { block, viewport: "desktop" },
    provides: {
      [EDITOR_KEY]: { updateBlock: () => {}, selectBlock: () => {}, state: {} },
      ...provides,
    },
  } as never);
}

describe("block empty states are edit-only", () => {
  it.each([
    ["image", ImageBlock, () => createImageBlock({ src: "" }), "Click to add image URL"],
    ["video", VideoBlock, () => createVideoBlock({ url: "" }), "Add a video URL"],
    ["html", HtmlBlock, () => createHtmlBlock({ content: "" }), "Add HTML content in the panel"],
    ["menu", MenuBlock, () => createMenuBlock({ items: [] }), "Add menu links"],
    ["table", TableBlock, () => createTableBlock({ rows: [] }), "Add a table"],
    ["social", SocialIconsBlock, () => createSocialIconsBlock({ icons: [] }), "Add social icons"],
  ] as const)("%s renders nothing on a preview surface", (_name, component, make, prompt) => {
    const preview = mountBlock(component, make(), surface(true));
    expect(preview.element.nodeType).toBe(Node.COMMENT_NODE);
    expect(preview.text()).toBe("");

    const editing = mountBlock(component, make(), surface(false));
    expect(editing.element.nodeType).toBe(Node.ELEMENT_NODE);
    expect(editing.text()).toContain(prompt);
  });

  it("image: falls back to the editor's preview mode where no surface provides the key", () => {
    const editor = (previewMode: boolean) => ({
      [EDITOR_KEY]: { state: { previewMode } },
      [TRANSLATIONS_KEY]: enTranslations,
    });
    const block = createImageBlock({ src: "" });
    expect(mountBlock(ImageBlock, block, editor(true)).find('[data-testid="image-drop-zone"]').exists()).toBe(false);
    expect(mountBlock(ImageBlock, block, editor(false)).find('[data-testid="image-drop-zone"]').exists()).toBe(true);
  });

  it("image: a merge-tag src keeps its token box in a preview, as the email draws an image there", () => {
    const wrapper = mountBlock(
      ImageBlock,
      createImageBlock({ src: "{{ logo }}" }),
      surface(true),
    );
    expect(wrapper.find('[data-testid="image-drop-zone"]').exists()).toBe(true);
    expect(wrapper.text()).toContain("logo");
  });

  it("video: a merge-tag url with no thumbnail collapses in a preview, one with a thumbnail keeps its box", () => {
    const bare = createVideoBlock({ url: "{{ video }}" });
    expect(mountBlock(VideoBlock, bare, surface(true)).element.nodeType).toBe(Node.COMMENT_NODE);
    expect(mountBlock(VideoBlock, bare, surface(false)).text()).toContain("video");

    const thumbed = createVideoBlock({
      url: "{{ video }}",
      thumbnailUrl: "https://x.test/t.png",
    });
    expect(mountBlock(VideoBlock, thumbed, surface(true)).text()).toContain("video");
  });

  it("social: a preview drops a custom icon with no image, editing keeps its box", () => {
    const block = createSocialIconsBlock({ icons: [facebook, blankCustom] });
    const preview = mountBlock(SocialIconsBlock, block, surface(true));
    expect(preview.findAll("a")).toHaveLength(1);
    expect(preview.find('[role="img"]').exists()).toBe(false);

    const editing = mountBlock(SocialIconsBlock, block, surface(false));
    expect(editing.findAll("a")).toHaveLength(2);
    expect(editing.find('[role="img"]').attributes("aria-label")).toBe(
      enTranslations.social.customIconMissing,
    );

    const onlyBlank = createSocialIconsBlock({ icons: [blankCustom] });
    expect(mountBlock(SocialIconsBlock, onlyBlank, surface(true)).element.nodeType).toBe(Node.COMMENT_NODE);
  });

  it("table: the empty-cell placeholder only matches editable cells", () => {
    const source = readFileSync(
      resolve(__dirname, "../src/components/blocks/TableBlock.vue"),
      "utf8",
    );
    const rules = source.match(/[^{}]*:empty::before[^{]*(?=\{)/g) ?? [];
    expect(rules).toHaveLength(1);
    const selectors = rules[0]!.replace(/\/\*[\s\S]*?\*\//g, "").split(",");
    expect(selectors.map((s) => s.trim())).toEqual([
      '.tpl-table-editable :deep(th[contenteditable="true"]:empty::before)',
      '.tpl-table-editable :deep(td[contenteditable="true"]:empty::before)',
    ]);
  });
});

describe("spacer guide is edit-only on every preview surface", () => {
  function mountSpacer(readOnly: boolean, previewMode: boolean) {
    return mountBlock(SpacerBlock, createSpacerBlock({ height: 24 }), {
      [READ_ONLY_SURFACE_KEY]: computed(() => readOnly),
      [EDITOR_KEY]: { state: { previewMode } },
    });
  }

  it("hides the guide on a read-only surface while the editor is editing (test-email dialog)", () => {
    const wrapper = mountSpacer(true, false);
    const box = wrapper.element.firstElementChild as HTMLElement;
    expect(box.classList.contains("tpl:border-dashed")).toBe(false);
    expect(box.style.borderColor).toBe("");
    expect(box.style.height).toBe("24px");
    expect(wrapper.text()).toBe("");
  });

  it("shows the guide on an editing surface", () => {
    const wrapper = mountSpacer(false, false);
    const box = wrapper.element.firstElementChild as HTMLElement;
    expect(box.classList.contains("tpl:border-dashed")).toBe(true);
    expect(box.style.borderColor).toBe("var(--tpl-border)");
    expect(wrapper.text()).toBe("24px");
  });
});

describe("preview surfaces drop a block the email skips, padding included", () => {
  function mountWrapper(block: Block, readOnly: boolean) {
    return mountEditor(BlockWrapper, {
      props: { block, isSelected: false, viewport: "desktop", previewMode: false },
      provides: { [READ_ONLY_SURFACE_KEY]: computed(() => readOnly) },
      slots: { default: () => h("div", { class: "tpl-test-child" }, "child") },
    } as never);
  }

  it("BlockWrapper: drops an empty image on a read-only surface even when previewMode is false", () => {
    expect(mountWrapper(createImageBlock({ src: "" }), true).find(".tpl-block").exists()).toBe(false);
    expect(mountWrapper(createImageBlock({ src: "" }), false).find(".tpl-block").exists()).toBe(true);
    expect(
      mountWrapper(createImageBlock({ src: "https://x.test/a.png" }), true).find(".tpl-block").exists(),
    ).toBe(true);
  });

  it("BlockPreviewCanvas: renders no wrapper for an empty block, at the top level or in a section", () => {
    const content = createDefaultTemplateContent();
    const section = createSectionBlock({
      columns: "1",
      children: [[createImageBlock({ src: "" }), createSpacerBlock({ height: 8 })]],
    });
    const blocks = [
      createImageBlock({ src: "" }),
      createParagraphBlock({ content: "<p>Kept</p>" }),
      section,
    ];
    content.blocks = blocks;
    const wrapper = mountEditor(BlockPreviewCanvas, {
      props: { blocks },
      provides: {
        [EDITOR_KEY]: { content: ref(content), state: {} },
        [TRANSLATIONS_KEY]: enTranslations,
      },
    } as never);

    const canvas = wrapper.get('[data-testid="block-preview-canvas"]');
    expect(canvas.element.children).toHaveLength(2);
    expect(canvas.text()).toContain("Kept");
    expect(wrapper.find('[data-testid="image-drop-zone"]').exists()).toBe(false);
    // The section's column keeps the spacer's wrapper only.
    const column = canvas.element.children[1]!.querySelector(
      ".tpl\\:flex > div",
    ) as HTMLElement;
    expect(column.children).toHaveLength(1);
  });
});

describe("section column placeholder in a preview", () => {
  function columns(children: Block[][]): HTMLElement[] {
    const section = createSectionBlock({ columns: "2", children });
    const content = createDefaultTemplateContent();
    content.blocks = [section];
    const wrapper = mountEditor(BlockPreviewCanvas, {
      props: { blocks: [section] },
      provides: {
        [EDITOR_KEY]: { content: ref(content), state: {} },
        [TRANSLATIONS_KEY]: enTranslations,
      },
    } as never);
    // The section's column lists; the preview canvas has none of its own.
    return wrapper
      .findAllComponents(VueDraggable)
      .map((list) => list.element as HTMLElement);
  }

  it("gives a column left with nothing the email's 34px placeholder, and a kept block none", () => {
    const [skipped, kept] = columns([
      [createImageBlock({ src: "" })],
      [createSpacerBlock({ height: 8 })],
    ]);
    expect(skipped!.querySelectorAll(".tpl-block")).toHaveLength(0);
    expect(skipped!.classList.contains("tpl:min-h-[34px]")).toBe(true);
    expect(kept!.querySelectorAll(".tpl-block")).toHaveLength(1);
    expect(kept!.classList.contains("tpl:min-h-[34px]")).toBe(false);
  });
});

describe("real Editor.vue in preview mode", () => {
  const wrappers: VueWrapper[] = [];
  afterEach(() => {
    for (const wrapper of wrappers.splice(0)) wrapper.unmount();
    document.body.innerHTML = "";
  });

  it("shows the empty image while editing and drops it in preview", async () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createImageBlock({ id: "empty-image", src: "" }),
      createParagraphBlock({ id: "text", content: "<p>Hello</p>" }),
    ];
    const wrapper = mount(Editor, {
      attachTo: document.body,
      props: {
        config: { container: document.createElement("div"), content },
        translations: await loadTranslations("en"),
        fontsManager: useFonts(undefined),
      } as never,
      global: { stubs: { teleport: true } },
    });
    wrappers.push(wrapper);
    await flushPromises();

    const image = () => wrapper.find('[data-block-id="empty-image"]');
    expect(image().exists()).toBe(true);
    expect(image().text()).toContain("Click to add image URL");

    await wrapper.find(".tpl-preview-toggle").trigger("click");
    await flushPromises();

    expect(image().exists()).toBe(false);
    expect(wrapper.find('[data-block-id="text"]').exists()).toBe(true);
  });
});
