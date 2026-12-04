// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { reactive, shallowRef } from "vue";
import type { Editor } from "@tiptap/core";
import { createParagraphBlock } from "@templatical/types";
import ParagraphEditor from "../src/components/blocks/ParagraphEditor.vue";
import en from "../src/i18n/locales/en";
import { EDITOR_KEY, MERGE_TAGS_KEY, TRANSLATIONS_KEY } from "../src/keys";
import { mountEditor } from "./helpers/mount";

/**
 * Importers style a paragraph in one shape: `text-align` on the `<p>`, colour
 * and size on a span inside it (`styleParagraph` in import-mjml's
 * `text-inference.ts`). This holds the real paragraph editor to that shape:
 * an edit keeps all three. A colour written on the `<p>` itself has no editor
 * mark to hold it and is dropped, which is why importers never write it there.
 */

let wrapper: VueWrapper<any> | null = null;

afterEach(() => {
  try {
    wrapper?.unmount();
  } finally {
    wrapper = null;
    document.body.innerHTML = "";
  }
});

async function editOnce(content: string): Promise<string> {
  const block = reactive(createParagraphBlock({ content }));
  wrapper = mountEditor(ParagraphEditor, {
    props: { block, toolbarPosition: { top: 0, left: 0 } },
    attachTo: document.body,
    provides: {
      [EDITOR_KEY]: {
        updateBlock: (_id: string, patch: { content: string }) => {
          block.content = patch.content;
        },
      },
      [TRANSLATIONS_KEY]: en,
      [MERGE_TAGS_KEY]: shallowRef([]),
    },
    global: { stubs: { ParagraphToolbar: true, RichTextLinkDialog: true } },
  });
  const editor = await vi.waitFor(
    () => {
      const dom = wrapper!.find(".ProseMirror");
      const instance = dom.exists()
        ? (dom.element as Element & { editor?: Editor }).editor
        : undefined;
      if (!instance) throw new Error("TipTap editor not constructed yet");
      return instance;
    },
    { timeout: 15_000 },
  );
  editor.commands.focus("end");
  editor.commands.insertContent("!");
  await flushPromises();
  return block.content;
}

function styleOf(html: string, selector: string): string {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host.querySelector(selector)?.getAttribute("style") ?? "";
}

describe("an imported paragraph's styles through an edit", () => {
  it("keeps alignment on the paragraph and colour and size on the span", async () => {
    const content = await editOnce(
      '<p style="text-align: right;"><span style="color: #ff0000; font-size: 12px;">Prices</span></p>',
    );

    expect(content).toContain("Prices!");
    expect(styleOf(content, "p")).toBe("text-align: right;");
    expect(styleOf(content, "p span")).toContain("color: #ff0000");
    expect(styleOf(content, "p span")).toContain("font-size: 12px");
  });

  it("drops a colour written on the paragraph itself", async () => {
    const content = await editOnce('<p style="color: #ff0000;">Prices</p>');

    expect(content).toContain("Prices!");
    expect(content).not.toContain("#ff0000");
  });
});
