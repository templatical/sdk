// @vitest-environment happy-dom
import "./dom-stubs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, effectScope, h, nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import {
  createButtonBlock,
  createParagraphBlock,
  createTitleBlock,
  type Block,
} from "@templatical/types";
import type { FakeChunk } from "./helpers/fakeChunk";
import { mountEditor } from "./helpers/mount";
import { PREFETCH_MEDIA_KEY } from "../src/keys";

const chunks = vi.hoisted(
  () =>
    ({}) as {
      title: FakeChunk;
      paragraph: FakeChunk;
      chat: FakeChunk;
      media: FakeChunk;
    },
);

vi.mock("../src/lazyChunks", async () => {
  const { defineComponent } = await import("vue");
  const { fakeChunk } = await import("./helpers/fakeChunk");
  const stub = defineComponent({ render: () => null });
  chunks.title = fakeChunk(stub);
  chunks.paragraph = fakeChunk(stub);
  chunks.chat = fakeChunk(stub);
  chunks.media = fakeChunk(stub);
  return {
    titleEditorChunk: chunks.title,
    paragraphEditorChunk: chunks.paragraph,
    aiChatPanelChunk: chunks.chat,
    mediaLibraryModalChunk: chunks.media,
  };
});

import BlockWrapper from "../src/components/blocks/BlockWrapper.vue";
import AiHeaderMenu from "../src/components/ai/AiHeaderMenu.vue";
import { useMediaFeature } from "../src/composables/useMediaFeature";
import { useMediaDropField } from "../src/composables/useMediaDropField";

beforeEach(() => {
  for (const chunk of Object.values(chunks)) chunk.reset();
});

describe("selecting a text block prefetches its editor", () => {
  function mountWrapper(block: Block, isSelected: boolean) {
    return mountEditor(BlockWrapper, {
      props: { block, isSelected, viewport: "desktop", previewMode: false },
      slots: { default: () => h("div", "x") },
    } as never);
  }

  it("fetches the title editor when a title is selected", async () => {
    const wrapper = mountWrapper(createTitleBlock(), false);
    expect(chunks.title.prefetch).toHaveBeenCalledTimes(0);
    await wrapper.setProps({ isSelected: true });
    expect(chunks.title.prefetch).toHaveBeenCalledTimes(1);
    expect(chunks.paragraph.prefetch).toHaveBeenCalledTimes(0);
  });

  it("fetches the paragraph editor for a paragraph mounted selected", () => {
    mountWrapper(createParagraphBlock(), true);
    expect(chunks.paragraph.prefetch).toHaveBeenCalledTimes(1);
    expect(chunks.title.prefetch).toHaveBeenCalledTimes(0);
  });

  it("fetches nothing for other blocks", async () => {
    const wrapper = mountWrapper(createButtonBlock(), false);
    await wrapper.setProps({ isSelected: true });
    expect(chunks.title.prefetch).toHaveBeenCalledTimes(0);
    expect(chunks.paragraph.prefetch).toHaveBeenCalledTimes(0);
  });
});

describe("the AI header button prefetches the chat panel", () => {
  function mountMenu() {
    return mountEditor(AiHeaderMenu, {
      props: {
        feature: {
          panel: ref(null),
          isAvailable: ref(true),
          has: () => true,
          open: vi.fn(),
          close: vi.fn(),
        },
      },
    } as never);
  }

  it.each(["pointerenter", "focus"])("on %s", async (event) => {
    const wrapper = mountMenu();
    await wrapper.get('[data-testid="ai-menu-trigger"]').trigger(event);
    expect(chunks.chat.prefetch).toHaveBeenCalledTimes(1);
  });
});

describe("media Browse prefetches the built-in library", () => {
  function feature(options: Parameters<typeof useMediaFeature>[0]) {
    const scope = effectScope();
    return scope.run(() => useMediaFeature(options))!;
  }

  it("prefetches when a provider opens the built-in library", () => {
    const result = feature({ provider: { list: vi.fn() } as never });
    expect(typeof result.prefetch).toBe("function");
    result.prefetch!();
    expect(chunks.media.prefetch).toHaveBeenCalledTimes(1);
  });

  it("offers no prefetch when a host onRequestMedia wins", () => {
    const result = feature({
      provider: { list: vi.fn() } as never,
      onRequestMedia: vi.fn(),
    });
    expect(result.prefetch).toBe(null);
  });

  it("offers no prefetch without a provider", () => {
    expect(feature({ onRequestMedia: vi.fn() }).prefetch).toBe(null);
  });

  it("a drop field calls the injected prefetch, and nothing without one", async () => {
    const prefetch = vi.fn();
    let fieldPrefetch!: () => void;
    const Field = defineComponent({
      setup() {
        const target = ref<HTMLElement>();
        ({ prefetchMediaBrowser: fieldPrefetch } = useMediaDropField({
          target,
          value: () => "",
          apply: () => {},
        }));
        return () => h("div", { ref: target });
      },
    });
    mount(Field, { global: { provide: { [PREFETCH_MEDIA_KEY]: prefetch } } });
    fieldPrefetch();
    expect(prefetch).toHaveBeenCalledTimes(1);

    mount(Field);
    await nextTick();
    expect(() => fieldPrefetch()).not.toThrow();
    expect(prefetch).toHaveBeenCalledTimes(1);
  });
});

describe("every trigger prefetches on hover and focus", () => {
  const read = (rel: string) =>
    readFileSync(join(import.meta.dirname, "../src", rel), "utf8");

  /**
   * The element carrying `marker`, up to its first child or close tag.
   * Attribute expressions can hold `>` (`count > 0`), so the tag's own `>`
   * is not a usable end.
   */
  /** The opening tag that carries `marker`, ending at its own `>`. */
  function tagWith(source: string, marker: string): string {
    const at = source.indexOf(marker);
    expect(at).toBeGreaterThan(-1);
    const start = source.lastIndexOf("<", at);
    // A `>` inside a quoted attribute (`count > 0`) doesn't end the tag.
    let quote: string | null = null;
    for (let i = start + 1; i < source.length; i++) {
      const ch = source[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        return source.slice(start, i + 1);
      }
    }
    throw new Error(`unterminated tag for ${marker}`);
  }

  it("reads only the marked opening tag, not its children", () => {
    const tag = tagWith(
      `<button data-x="a > b" @click="go">\n  <span @focus="f" />\n</button>`,
      '@click="go"',
    );
    expect(tag).toBe(`<button data-x="a > b" @click="go">`);
  });

  it.each([
    [
      "components/EditorHeader.vue",
      'data-testid="comments-trigger"',
      "commentsSidebarChunk.prefetch()",
    ],
    [
      "components/EditorHeader.vue",
      'data-testid="test-email-trigger"',
      "testEmailModalChunk.prefetch()",
    ],
    [
      "components/ai/AiHeaderMenu.vue",
      'data-testid="ai-menu-trigger"',
      "aiChatPanelChunk.prefetch()",
    ],
    [
      "components/Sidebar.vue",
      "caps.savedBlocks?.openBrowser()",
      "savedBlocksBrowserChunk.prefetch()",
    ],
    [
      "components/blocks/ImageBlock.vue",
      '@click.stop="openMediaBrowser"',
      "prefetchMediaBrowser",
    ],
    [
      "components/toolbar/ImageToolbar.vue",
      '@click="openMediaBrowser"',
      "prefetchMediaBrowser",
    ],
    [
      "components/toolbar/BackgroundImageControl.vue",
      '@click="openMediaBrowser"',
      "prefetchMediaBrowser",
    ],
    [
      "components/toolbar/SocialCustomIconFields.vue",
      '@click="openMediaBrowser"',
      "prefetchMediaBrowser",
    ],
    [
      "components/toolbar/fields/ImageField.vue",
      '@click="openMediaBrowser()"',
      "prefetchMediaBrowser",
    ],
    [
      "components/toolbar/VideoToolbar.vue",
      '@click="openMediaBrowser"',
      "prefetchMedia?.()",
    ],
  ])("%s (%s)", (file, marker, call) => {
    const tag = tagWith(read(file), marker);
    expect(tag).toContain(`@pointerenter="${call}"`);
    expect(tag).toContain(`@focus="${call}"`);
  });
});
