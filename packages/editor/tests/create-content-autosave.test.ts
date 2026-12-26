// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  type Template,
  type TemplateContent,
  type TemplatesProvider,
} from "@templatical/types";
import { init, type TemplaticalEditor } from "../src/index";

const AUTO_SAVE_MS = 10;

function content(...texts: string[]): TemplateContent {
  const result = createDefaultTemplateContent();
  result.blocks = texts.map((text, index) =>
    createParagraphBlock({ id: `p${index}`, content: `<p>${text}</p>` }),
  );
  return result;
}

function texts(value: TemplateContent): string[] {
  return value.blocks.map(
    (block) => (block as ReturnType<typeof createParagraphBlock>).content,
  );
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let handle: TemplaticalEditor | undefined;

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  handle?.unmount();
  handle = undefined;
  document.body.innerHTML = "";
});

describe("autosave while create({ content }) runs", () => {
  it.each(["created", "refused"])(
    "writes the open template's own edit, not the new content (%s)",
    async (outcome) => {
      const saved: [string, string[]][] = [];
      const templates: TemplatesProvider = {
        load: async (id) => ({ id, name: id, content: content("Open") }),
        create: async (input): Promise<Template> => {
          await wait(AUTO_SAVE_MS * 20);
          if (outcome === "refused") throw new Error("offline");
          return { id: "new", name: "new", content: input.content };
        },
        save: async (id, patch) => {
          saved.push([id, texts(patch.content!)]);
          return { id, name: id, content: patch.content! };
        },
        autoSave: true,
      };
      const container = document.createElement("div");
      document.body.appendChild(container);
      handle = await init({
        container,
        shadowDom: false,
        templates,
        changeDebounce: AUTO_SAVE_MS,
      });
      await handle.load("open");
      handle.insertBlock(
        createParagraphBlock({ id: "edit", content: "<p>Edit</p>" }),
      );

      const result = await handle
        .create({ content: content("New") })
        .catch((error: Error) => error.message);
      await wait(AUTO_SAVE_MS * 20);

      expect(saved).toEqual([["open", ["<p>Open</p>", "<p>Edit</p>"]]]);
      expect(texts(handle.getContent())).toEqual(
        outcome === "refused" ? ["<p>Open</p>", "<p>Edit</p>"] : ["<p>New</p>"],
      );
      if (outcome === "refused") expect(result).toBe("offline");
      else expect(result).toMatchObject({ id: "new" });
    },
  );
});
