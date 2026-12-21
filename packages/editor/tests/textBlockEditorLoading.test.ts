// @vitest-environment happy-dom
import "./dom-stubs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { createParagraphBlock, createTitleBlock } from "@templatical/types";
import type { FakeChunk } from "./helpers/fakeChunk";
import { mountEditor } from "./helpers/mount";
import { READ_ONLY_SURFACE_KEY } from "../src/keys";

const chunks = vi.hoisted(
  () => ({}) as { title: FakeChunk; paragraph: FakeChunk },
);

vi.mock("../src/lazyChunks", async () => {
  const { defineComponent, h } = await import("vue");
  const { fakeChunk } = await import("./helpers/fakeChunk");
  const editorStub = (name: string) =>
    defineComponent({
      name,
      props: { block: Object, toolbarPosition: Object },
      emits: ["done"],
      setup: () => () => h("div", { "data-testid": "rich-text-editor" }),
    });
  chunks.title = fakeChunk(editorStub("TitleEditorStub"));
  chunks.paragraph = fakeChunk(editorStub("ParagraphEditorStub"));
  return {
    titleEditorChunk: chunks.title,
    paragraphEditorChunk: chunks.paragraph,
  };
});

import ParagraphBlock from "../src/components/blocks/ParagraphBlock.vue";
import TitleBlock from "../src/components/blocks/TitleBlock.vue";

const cases = [
  {
    name: "paragraph",
    component: ParagraphBlock,
    block: () => createParagraphBlock({ content: "<p>Hello there</p>" }),
    chunk: () => chunks.paragraph,
  },
  {
    name: "title",
    component: TitleBlock,
    block: () => createTitleBlock({ content: "<p>Hello there</p>" }),
    chunk: () => chunks.title,
  },
] as const;

describe.each(cases)("$name block while the editor downloads", (c) => {
  let wrapper: VueWrapper<any> | null = null;

  beforeEach(() => {
    chunks.title.reset();
    chunks.paragraph.reset();
  });
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  function setup() {
    wrapper = mountEditor(
      c.component as never,
      {
        attachTo: document.body,
        props: { block: c.block(), viewport: "desktop" },
        provides: { [READ_ONLY_SURFACE_KEY]: computed(() => false) },
      } as never,
    );
    return wrapper;
  }

  it("keeps its text on screen and marks itself busy", async () => {
    const w = setup();
    await w.trigger("dblclick");

    expect(c.chunk().prefetch).toHaveBeenCalledTimes(1);
    expect(w.find('[data-testid="rich-text-editor"]').exists()).toBe(false);
    expect(w.get(".tpl-text-content").text()).toBe("Hello there");
    expect(w.attributes("aria-busy")).toBe("true");
    expect(w.classes()).toContain("tpl:cursor-progress");
  });

  it("swaps the text for the editor once it lands", async () => {
    const w = setup();
    await w.trigger("dblclick");
    await c.chunk().finish();

    expect(w.find('[data-testid="rich-text-editor"]').exists()).toBe(true);
    expect(w.find(".tpl-text-content").exists()).toBe(false);
    expect(w.attributes("aria-busy")).toBe(undefined);
  });

  it("opens the editor at once when its chunk is already in memory", async () => {
    await c.chunk().finish();
    const w = setup();
    await w.trigger("dblclick");

    expect(w.find('[data-testid="rich-text-editor"]').exists()).toBe(true);
    expect(w.attributes("aria-busy")).toBe(undefined);
  });

  it("cancels the pending edit when the user presses outside the block", async () => {
    const w = setup();
    await w.trigger("dblclick");
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    outside.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    await flushPromises();

    await c.chunk().finish();
    expect(w.find('[data-testid="rich-text-editor"]').exists()).toBe(false);
    expect(w.get(".tpl-text-content").text()).toBe("Hello there");
    outside.remove();
  });

  it("keeps the pending edit when the press lands inside the block", async () => {
    const w = setup();
    await w.trigger("dblclick");
    w.get(".tpl-text-content").element.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true }),
    );
    await flushPromises();

    await c.chunk().finish();
    expect(w.find('[data-testid="rich-text-editor"]').exists()).toBe(true);
  });

  it("cancels the pending edit on Escape", async () => {
    const w = setup();
    await w.trigger("dblclick");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();

    await c.chunk().finish();
    expect(w.find('[data-testid="rich-text-editor"]').exists()).toBe(false);
    expect(w.attributes("aria-busy")).toBe(undefined);
  });
});
