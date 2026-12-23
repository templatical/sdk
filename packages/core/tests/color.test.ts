import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createButtonBlock,
  createHtmlBlock,
  createDividerBlock,
  createTitleBlock,
} from "@templatical/types";
import { useEditor } from "../src/editor";
import { validateTemplate } from "../../template-tools/src/validate";

describe("core colour writes", () => {
  it("normalizes unset colour against the resulting block type", () => {
    const title = createTitleBlock();
    const divider = createDividerBlock();
    const content = createDefaultTemplateContent();
    content.blocks = [title, divider];
    const editor = useEditor({ content });
    editor.updateBlock(title.id, { type: "divider", color: "" } as never);
    editor.updateBlock(divider.id, { type: "title", color: "" } as never);
    expect((editor.state.content.blocks[0] as typeof divider).color).toBe("");
    expect(Object.hasOwn(editor.state.content.blocks[1], "color")).toBe(false);
  });
  it("canonicalizes block and settings colours and deletes unset fields", () => {
    const content = createDefaultTemplateContent();
    const title = createTitleBlock();
    content.blocks = [title];
    const editor = useEditor({ content });
    editor.updateBlock(title.id, { color: "RGB(100% 0% 50%)" });
    expect((editor.state.content.blocks[0] as typeof title).color).toBe(
      "#ff0080",
    );
    editor.updateBlock(title.id, { color: "transparent" });
    expect((editor.state.content.blocks[0] as typeof title).color).toBe(
      "transparent",
    );
    editor.updateBlock(title.id, { color: "" });
    expect(Object.hasOwn(editor.state.content.blocks[0], "color")).toBe(false);
    editor.updateBlock(title.id, { color: "{{ brand.color }}" });
    expect((editor.state.content.blocks[0] as typeof title).color).toBe(
      "{{ brand.color }}",
    );
    editor.updateSettings({ linkColor: "rebeccapurple" });
    expect(editor.state.content.settings.linkColor).toBe("#663399");
    editor.updateSettings({ linkColor: "" });
    expect(Object.hasOwn(editor.state.content.settings, "linkColor")).toBe(
      false,
    );
  });

  it("keeps required colours as empty strings when cleared", () => {
    const content = createDefaultTemplateContent();
    const button = createButtonBlock();
    content.blocks = [button];
    const editor = useEditor({ content });
    editor.updateBlock(button.id, { backgroundColor: "", textColor: " " });
    expect(
      (editor.state.content.blocks[0] as typeof button).backgroundColor,
    ).toBe("");
    expect((editor.state.content.blocks[0] as typeof button).textColor).toBe(
      "",
    );
    editor.updateSettings({ backgroundColor: "", textColor: " " });
    expect(editor.state.content.settings.backgroundColor).toBe("");
    expect(editor.state.content.settings.textColor).toBe("");
    expect(validateTemplate(editor.state.content).valid).toBe(true);
  });

  it("normalizes border maps and nested optional colours", () => {
    const content = createDefaultTemplateContent();
    const button = createButtonBlock();
    content.blocks = [button];
    const editor = useEditor({ content });
    editor.updateBlock(button.id, {
      border: {
        top: { width: 1, style: "solid", color: "RED" },
        right: { width: 0, style: "solid", color: "#000000" },
        bottom: { width: 0, style: "solid", color: "#000000" },
        left: { width: 0, style: "solid", color: "#000000" },
      },
      styles: { ...button.styles, backgroundColor: "" },
    });
    const updated = editor.state.content.blocks[0] as typeof button;
    expect(updated.border.top.color).toBe("#ff0000");
    expect(Object.hasOwn(updated.styles, "backgroundColor")).toBe(false);
  });

  it("accepts primitive nested values and block types with no colour fields", () => {
    const content = createDefaultTemplateContent();
    const title = createTitleBlock();
    const html = createHtmlBlock();
    content.blocks = [title, html];
    const editor = useEditor({ content });
    editor.updateBlock(title.id, {
      styles: null as unknown as typeof title.styles,
    });
    expect(editor.state.content.blocks[0].styles).toBeNull();
    editor.updateBlock(html.id, { content: "<p>hello</p>" });
    expect((editor.state.content.blocks[1] as typeof html).content).toBe(
      "<p>hello</p>",
    );
  });
});
