import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createButtonBlock,
  createHtmlBlock,
  createMenuBlock,
  createTitleBlock,
} from "@templatical/types";
import { lintStructure } from "../../src";
import { colorInvalid } from "../../src/structure/rules/color";

describe("structure colour rules", () => {
  it("reports unreadable, non-canonical and alpha colours and fixes canonical spelling", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createTitleBlock({ color: "not-a-colour" }),
      createTitleBlock({ color: "#ABC" }),
      createTitleBlock({ color: "rgba(12, 34, 56, 0.5)" }),
      createTitleBlock({ color: "{{ brand.color }}" }),
    ];
    const issues = lintStructure(content).filter((issue) =>
      issue.ruleId.startsWith("structure.color-"),
    );
    expect(issues.map(({ ruleId, severity }) => [ruleId, severity])).toEqual([
      ["structure.color-invalid", "warning"],
      ["structure.color-non-canonical", "info"],
      ["structure.color-alpha", "info"],
    ]);
    const patches: unknown[] = [];
    issues[1].fix?.apply({
      updateBlock: (_id, patch) => patches.push(patch),
      updateSettings: () => undefined,
      removeBlock: () => undefined,
    });
    expect(patches).toEqual([{ color: "#aabbcc" }]);
  });

  it("fixes settings and nested array and border colours", () => {
    const content = createDefaultTemplateContent();
    content.settings.linkColor = "RED";
    const menu = createMenuBlock({
      items: [
        {
          id: "item",
          text: "Item",
          url: "https://example.com",
          openInNewTab: false,
          bold: false,
          underline: false,
          color: "#ABC",
        },
      ],
    });
    const button = createButtonBlock({
      border: {
        top: { width: 1, style: "solid", color: "#ABC" },
        right: { width: 0, style: "solid", color: "#000000" },
        bottom: { width: 0, style: "solid", color: "#000000" },
        left: { width: 0, style: "solid", color: "#000000" },
      },
    });
    content.blocks = [menu, button, createHtmlBlock()];
    const issues = lintStructure(content).filter(
      (issue) => issue.ruleId === "structure.color-non-canonical",
    );
    expect(issues.map((issue) => [issue.blockId, issue.message])).toEqual([
      [null, expect.stringContaining("linkColor")],
      [menu.id, expect.stringContaining("items.0.color")],
      [button.id, expect.stringContaining("border.top.color")],
    ]);
    const patches: unknown[] = [];
    for (const issue of issues)
      issue.fix?.apply({
        updateBlock: (id, patch) => patches.push([id, patch]),
        updateSettings: (patch) => patches.push([null, patch]),
        removeBlock: () => undefined,
      });
    expect(patches).toEqual([
      [null, { linkColor: "#ff0000" }],
      [menu.id, { items: [{ ...menu.items[0], color: "#aabbcc" }] }],
      [
        button.id,
        {
          border: {
            ...button.border,
            top: { ...button.border.top, color: "#aabbcc" },
          },
        },
      ],
    ]);
  });

  it("ignores non-object nested values while reporting an invalid colour value", () => {
    const content = createDefaultTemplateContent();
    const title = createTitleBlock({ color: 17 as unknown as string });
    title.styles = null as unknown as typeof title.styles;
    content.blocks = [title];
    expect(
      colorInvalid.template!(content, {} as never).map((hit) => hit.blockId),
    ).toEqual([title.id]);
  });
});
