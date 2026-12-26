import "./dom-stubs";
import { describe, expect, it } from "vitest";
import { ref } from "vue";
import {
  createButtonBlock,
  createDefaultTemplateContent,
  createSectionBlock,
  createTitleBlock,
  createWrapperBlock,
  sourceHash,
  type ButtonBlock,
} from "@templatical/types";
import { lintStructure } from "@templatical/quality";
import { useTemplateLint } from "../src/composables/useTemplateLint";

describe("colour lint fixes", () => {
  it("refreshes the selected field's fix on a button", async () => {
    const content = ref(createDefaultTemplateContent());
    const button = createButtonBlock({
      backgroundColor: "red",
      textColor: "white",
    });
    content.value.blocks = [button];
    const lint = useTemplateLint({
      content,
      options: {},
      updateBlock: (id, patch) => {
        const index = content.value.blocks.findIndex(
          (block) => block.id === id,
        );
        content.value.blocks[index] = {
          ...content.value.blocks[index],
          ...patch,
        } as never;
      },
      updateSettings: () => undefined,
      deleteBlock: () => undefined,
      debounce: 0,
    });
    for (let i = 0; i < 200 && !lint.ready.value; i++)
      await new Promise((resolve) => setTimeout(resolve, 5));
    expect(lint.ready.value).toBe(true);
    const issues = lint.issues.value.filter(
      (issue) =>
        issue.ruleId === "structure.color-non-canonical" &&
        issue.blockId === button.id,
    );
    expect(issues.map((issue) => issue.fix?.fieldPath)).toEqual([
      "backgroundColor",
      "textColor",
    ]);
    lint.applyFix(issues[1]);
    expect((content.value.blocks[0] as ButtonBlock).backgroundColor).toBe(
      "red",
    );
    expect((content.value.blocks[0] as ButtonBlock).textColor).toBe("#ffffff");
    lint.destroy();
  });

  it("hands a fix the block in the language being edited", async () => {
    const content = ref(createDefaultTemplateContent());
    content.value.settings.locales = ["de"];
    content.value.blocks = [
      {
        id: "m1",
        type: "menu",
        items: [
          { id: "i1", text: "Shop", url: "https://example.com", color: "red" },
        ],
        styles: {},
        l10n: {
          de: {
            text: {
              "items.i1.text": {
                value: "Laden",
                sourceHash: sourceHash("Shop"),
              },
            },
          },
        },
      } as never,
    ];
    const patches: unknown[] = [];
    const lint = useTemplateLint({
      content,
      options: { contentLocale: "de" },
      updateBlock: (_id, patch) => patches.push(patch),
      updateSettings: () => undefined,
      deleteBlock: () => undefined,
      debounce: 0,
    });
    for (let i = 0; i < 200 && !lint.ready.value; i++)
      await new Promise((resolve) => setTimeout(resolve, 5));
    const issue = lint.issues.value.find(
      (candidate) =>
        candidate.ruleId === "structure.color-non-canonical" &&
        candidate.blockId === "m1",
    );
    expect(issue?.fix?.fieldPath).toBe("items.0.color");
    lint.applyFix(issue!);
    expect(patches).toEqual([
      {
        items: [
          {
            id: "i1",
            text: "Laden",
            url: "https://example.com",
            color: "#ff0000",
          },
        ],
      },
    ]);
    lint.destroy();
  });

  it("reads a nested block from current content and ignores a removed block", () => {
    const title = createTitleBlock({ color: "red" });
    const section = createSectionBlock({ children: [[title]] });
    const wrapper = createWrapperBlock({
      children: [section, createTitleBlock({ color: "#000000" })],
    });
    const content = ref(createDefaultTemplateContent());
    content.value.blocks = [wrapper];
    const issue = lintStructure(content.value).find(
      (candidate) =>
        candidate.ruleId === "structure.color-non-canonical" &&
        candidate.blockId === title.id,
    )!;
    const updates: string[] = [];
    const lint = useTemplateLint({
      content,
      options: { disabled: true },
      updateBlock: (_id, patch) => {
        title.color = patch.color as string;
        updates.push(title.color);
      },
      updateSettings: () => undefined,
      deleteBlock: () => undefined,
    });
    lint.applyFix(issue);
    expect(title.color).toBe("#ff0000");
    section.children = [[]];
    lint.applyFix(issue);
    expect(updates).toEqual(["#ff0000"]);
    lint.destroy();
  });
});
