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
import { expectLinear } from "../helpers/expectLinear";

describe("structure colour rules", () => {
  it("scans unmatched braces linearly and still exempts merge tags", () => {
    const content = createDefaultTemplateContent();
    const title = createTitleBlock({ color: "{{ brand.color }}" });
    content.blocks = [title];
    expect(colorInvalid.template!(content, {} as never)).toEqual([]);
    title.color = "{".repeat(20_000);
    expect(colorInvalid.template!(content, {} as never)).toEqual([
      { blockId: title.id, params: { field: "color" } },
    ]);
    expectLinear((n) => {
      const raw = "{".repeat(n);
      return () => {
        title.color = raw;
        return colorInvalid.template!(content, {} as never);
      };
    }, 3_000);
  });

  it("identifies each button colour field", () => {
    const content = createDefaultTemplateContent();
    const button = createButtonBlock({
      backgroundColor: "red",
      textColor: "white",
    });
    content.blocks = [button];
    const issues = lintStructure(content).filter(
      (issue) =>
        issue.ruleId === "structure.color-non-canonical" &&
        issue.blockId === button.id,
    );
    expect(issues.map((issue) => issue.fix?.fieldPath)).toEqual([
      "backgroundColor",
      "textColor",
    ]);
  });

  it("composes two menu item fixes from one lint pass", () => {
    const content = createDefaultTemplateContent();
    const menu = createMenuBlock({
      items: [
        {
          id: "one",
          text: "One",
          url: "#",
          openInNewTab: false,
          bold: false,
          underline: false,
          color: "red",
        },
        {
          id: "two",
          text: "Two",
          url: "#",
          openInNewTab: false,
          bold: false,
          underline: false,
          color: "blue",
        },
      ],
    });
    content.blocks = [menu];
    const issues = lintStructure(content).filter(
      (issue) =>
        issue.ruleId === "structure.color-non-canonical" &&
        issue.blockId === menu.id,
    );
    expect(issues.map((issue) => issue.fix?.fieldPath)).toEqual([
      "items.0.color",
      "items.1.color",
    ]);
    const callerContent = structuredClone(content);
    for (const issue of issues)
      issue.fix!.apply({
        updateBlock: (_id, patch) => {
          callerContent.blocks[0] = {
            ...callerContent.blocks[0],
            ...patch,
          } as never;
        },
        getBlock: (id) => callerContent.blocks.find((block) => block.id === id),
        updateSettings: () => undefined,
        deleteBlock: () => undefined,
      });
    expect(
      (callerContent.blocks[0] as typeof menu).items.map((item) => item.color),
    ).toEqual(["#ff0000", "#0000ff"]);
  });

  it("does not write a colour fix after its block is removed", () => {
    const content = createDefaultTemplateContent();
    const title = createTitleBlock({ color: "red" });
    content.blocks = [title];
    const issue = lintStructure(content).find(
      (candidate) =>
        candidate.ruleId === "structure.color-non-canonical" &&
        candidate.blockId === title.id,
    )!;
    content.blocks = [];
    const patches: unknown[] = [];
    issue.fix!.apply({
      updateBlock: (_id, patch) => patches.push(patch),
      getBlock: (id) => content.blocks.find((block) => block.id === id),
      updateSettings: () => undefined,
      deleteBlock: () => undefined,
    });
    expect(patches).toEqual([]);
  });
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
      getBlock: (id) => content.blocks.find((block) => block.id === id),
      updateSettings: () => undefined,
      deleteBlock: () => undefined,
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
        getBlock: (id) => content.blocks.find((block) => block.id === id),
        updateSettings: (patch) => patches.push([null, patch]),
        deleteBlock: () => undefined,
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
