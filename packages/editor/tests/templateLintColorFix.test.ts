import "./dom-stubs";
import { describe, expect, it } from "vitest";
import { ref } from "vue";
import {
  createButtonBlock,
  createDefaultTemplateContent,
  type ButtonBlock,
} from "@templatical/types";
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
      removeBlock: () => undefined,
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
});
