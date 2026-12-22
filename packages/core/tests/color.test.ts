import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createButtonBlock,
  createTitleBlock,
} from "@templatical/types";
import { useEditor } from "../src/editor";
import { validateTemplate } from "../../template-tools/src/validate";

describe("core colour writes", () => {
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
});
