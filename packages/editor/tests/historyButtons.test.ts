// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { nextTick, reactive } from "vue";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
} from "@templatical/types";
import { init, type TemplaticalEditor } from "../src/index";

const mounted: Array<{ editor: TemplaticalEditor; container: HTMLElement }> =
  [];

afterEach(() => {
  for (const { editor, container } of mounted.splice(0)) {
    editor.unmount();
    container.remove();
  }
});

function content() {
  const result = createDefaultTemplateContent();
  result.blocks = [
    createParagraphBlock({ id: "first", content: "<p>First</p>" }),
    createParagraphBlock({ id: "second", content: "<p>Second</p>" }),
  ];
  return result;
}

async function open(config: Record<string, unknown> = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const editor = await init({ container, content: content(), ...config });
  mounted.push({ editor, container });
  await nextTick();
  const root = (container.shadowRoot ?? container) as ParentNode;
  const button = (name: string) =>
    root.querySelector<HTMLButtonElement>(`[data-testid="history-${name}"]`)!;
  const blockIds = () => editor.getContent().blocks.map((block) => block.id);
  async function deleteFirstBlock() {
    root
      .querySelector<HTMLElement>('[data-block-id="first"]')!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Delete", bubbles: true }),
    );
    await nextTick();
  }
  return { editor, container, root, button, blockIds, deleteFirstBlock };
}

describe.each([true, false])(
  "undo and redo buttons with shadowDom=%s",
  (shadowDom) => {
    it("come first in the header, both unavailable without a step", async () => {
      const { root, button } = await open({ shadowDom });
      const left = root.querySelector(".tpl-header-left")!;
      expect(left.firstElementChild?.className).toContain(
        "tpl-history-buttons",
      );
      expect(button("undo").getAttribute("aria-label")).toBe("Undo");
      expect(button("redo").getAttribute("aria-label")).toBe("Redo");
      expect(button("undo").getAttribute("aria-disabled")).toBe("true");
      expect(button("redo").getAttribute("aria-disabled")).toBe("true");
    });

    it("undo and redo an edit and show what is available", async () => {
      const { button, blockIds, deleteFirstBlock } = await open({ shadowDom });
      await deleteFirstBlock();
      expect(blockIds()).toEqual(["second"]);
      expect(button("undo").getAttribute("aria-disabled")).toBe("false");

      button("undo").click();
      await nextTick();
      expect(blockIds()).toEqual(["first", "second"]);
      expect(button("redo").getAttribute("aria-disabled")).toBe("false");

      button("redo").click();
      await nextTick();
      expect(blockIds()).toEqual(["second"]);
      expect(button("redo").getAttribute("aria-disabled")).toBe("true");
    });

    it("never use the disabled attribute, so the focus stays on the button", async () => {
      const { root, button, deleteFirstBlock } = await open({ shadowDom });
      await deleteFirstBlock();
      while (button("undo").getAttribute("aria-disabled") === "false") {
        button("undo").focus();
        button("undo").click();
        await nextTick();
      }
      expect(button("undo").disabled).toBe(false);
      const scope = shadowDom ? (root as ShadowRoot) : document;
      expect(scope.activeElement).toBe(button("undo"));
    });

    it("header.historyButtons: false hides them, not the shortcut", async () => {
      const { button, blockIds, deleteFirstBlock } = await open({
        shadowDom,
        header: { historyButtons: false },
      });
      expect(button("undo")).toBeNull();
      expect(button("redo")).toBeNull();

      await deleteFirstBlock();
      expect(blockIds()).toEqual(["second"]);
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "z",
          ctrlKey: true,
          bubbles: true,
        }),
      );
      expect(blockIds()).toEqual(["first", "second"]);
    });

    it("read the option once, so a later change doesn't move the header", async () => {
      const header = reactive({ historyButtons: false });
      const { button } = await open({ shadowDom, header });
      header.historyButtons = true;
      await nextTick();
      expect(button("undo")).toBeNull();
    });
  },
);

it("labels the buttons in the editor's language", async () => {
  const { button } = await open({ uiLocale: "de" });
  expect(button("undo").title).toBe("Rückgängig");
  expect(button("redo").title).toBe("Wiederholen");
});
