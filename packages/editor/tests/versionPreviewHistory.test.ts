// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  type TemplateContent,
} from "@templatical/types";
import type { UseEditorReturn, UseHistoryReturn } from "@templatical/core";
import Editor from "../src/Editor.vue";
import Canvas from "../src/components/Canvas.vue";
import EditorHeader from "../src/components/EditorHeader.vue";
import { useFonts } from "../src/composables";
import { loadTranslations } from "../src/i18n";
import { EDITOR_KEY, HISTORY_KEY } from "../src/keys";

/**
 * A version on the canvas is a preview. The undo history belongs to the
 * author's own document, so nothing done while the preview is open may read
 * from it or write to it: an undo would put an old step of the document over
 * the preview, and leave the previewed version behind as a redo step.
 */
function content(text: string): TemplateContent {
  const result = createDefaultTemplateContent();
  result.blocks = [
    createParagraphBlock({ id: "paragraph", content: `<p>${text}</p>` }),
  ];
  return result;
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

let unmount: (() => void) | null = null;
afterEach(() => {
  unmount?.();
  unmount = null;
  document.body.innerHTML = "";
});

async function open() {
  const translations = await loadTranslations("en");
  const wrapper = mount(Editor, {
    attachTo: document.body,
    props: {
      config: {
        container: document.body,
        content: content("start"),
        versionHistory: {
          list: async () => ({ versions: [] }),
          getContent: async () => content("old version"),
          create: false,
          restore: async () => ({
            id: "t",
            name: "t",
            content: content("old version"),
          }),
        },
        templates: {
          load: async () => ({ id: "t", name: "t", content: content("start") }),
          create: async (input: { content: TemplateContent }) => ({
            id: "t",
            name: "t",
            content: input.content,
          }),
          save: async () => ({ id: "t", name: "t", content: content("x") }),
        },
      } as never,
      translations,
      fontsManager: useFonts(),
      shadowRoot: undefined,
    } as never,
  });
  unmount = () => wrapper.unmount();
  await flushPromises();
  const provides = (
    wrapper.findComponent(Canvas).vm.$ as unknown as {
      provides: Record<symbol, unknown>;
    }
  ).provides;
  const editor = provides[EDITOR_KEY as symbol] as UseEditorReturn;
  const history = provides[HISTORY_KEY as symbol] as UseHistoryReturn;
  const versions = wrapper.findComponent(EditorHeader).props(
    "versionHistory",
  ) as unknown as {
    navigate: (version: { id: string; createdAt: string }) => Promise<void>;
    cancelPreview: () => void;
    confirmRestore: () => Promise<void>;
  };
  const text = () =>
    (editor.content.value.blocks[0] as { content: string }).content;
  const press = (init: KeyboardEventInit) =>
    document.dispatchEvent(
      new KeyboardEvent("keydown", { ...init, bubbles: true }),
    );
  await (
    editor as unknown as { create: (o: object) => Promise<unknown> }
  ).create({ name: "t" });
  editor.updateBlock("paragraph", { content: "<p>edited</p>" } as never);
  await nextTick();
  return { wrapper, editor, history, versions, text, press };
}

const VERSION = { id: "v1", createdAt: "2026-08-16T10:00:00Z" };

describe("undo history while a version is previewed", () => {
  it("ignores undo during the preview and keeps the steps for afterwards", async () => {
    const { history, versions, text, press } = await open();
    expect(history.canUndo.value).toBe(true);

    await versions.navigate(VERSION);
    expect(text()).toBe("<p>old version</p>");
    expect(history.canUndo.value).toBe(false);

    press({ key: "z", ctrlKey: true });
    history.undo();
    expect(text()).toBe("<p>old version</p>");

    versions.cancelPreview();
    expect(text()).toBe("<p>edited</p>");
    expect(history.canUndo.value).toBe(true);
    expect(history.canRedo.value).toBe(false);

    history.undo();
    expect(text()).toBe("<p>start</p>");
  });

  it("ignores redo during the preview and keeps the step for afterwards", async () => {
    const { history, versions, text } = await open();
    history.undo();
    expect(history.canRedo.value).toBe(true);

    await versions.navigate(VERSION);
    expect(history.canRedo.value).toBe(false);
    history.redo();
    expect(text()).toBe("<p>old version</p>");

    versions.cancelPreview();
    history.redo();
    expect(text()).toBe("<p>edited</p>");
  });

  it("records no step for an edit made on the previewed version", async () => {
    const { editor, history, versions, text } = await open();
    await versions.navigate(VERSION);
    editor.deleteBlock("paragraph");
    expect(editor.content.value.blocks).toEqual([]);

    versions.cancelPreview();
    expect(text()).toBe("<p>edited</p>");
    history.undo();
    expect(text()).toBe("<p>start</p>");
  });

  it("works again after a restore, which starts a new history", async () => {
    const { editor, history, versions, text } = await open();
    await versions.navigate(VERSION);
    await versions.confirmRestore();
    expect(text()).toBe("<p>old version</p>");
    expect(history.canUndo.value).toBe(false);

    editor.updateBlock("paragraph", { content: "<p>after</p>" } as never);
    expect(history.canUndo.value).toBe(true);
    history.undo();
    expect(text()).toBe("<p>old version</p>");
  });
});
