// @vitest-environment happy-dom
import "./dom-stubs";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref, type Ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import { useEditor } from "@templatical/core";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  createSectionBlock,
  createTitleBlock,
  type SectionBlock as SectionBlockType,
} from "@templatical/types";
import BlockWrapper from "../src/components/blocks/BlockWrapper.vue";
import SectionBlock from "../src/components/blocks/SectionBlock.vue";
import { CAPABILITIES_KEY, EDITOR_KEY, READ_ONLY_SURFACE_KEY } from "../src/keys";
import { mountEditor } from "./helpers/mount";

/**
 * A block inside a section column offers "Select section" in its action bar.
 *
 * A section whose children fill it (padding 0, common after an HTML import)
 * has no bare area to click: every click lands on a child. Without this
 * button its settings, duplicate, delete, move and save are unreachable
 * (#1397). Labels are stubbed to their key paths by `mountEditor`.
 */

const SELECT_PARENT = '[data-testid="block-select-parent"]';

afterEach(() => {
  document.body.innerHTML = "";
});

describe("BlockWrapper select-section button", () => {
  function mountWrapper(nested: boolean) {
    return mountEditor(BlockWrapper, {
      props: {
        block: createTitleBlock({ content: "<p>Hi</p>", level: 2 }),
        isSelected: true,
        nested,
      },
      slots: { default: () => h("div", "child") },
    } as never);
  }

  it("renders on a selected nested block, labelled for assistive tech", () => {
    const button = mountWrapper(true).find(SELECT_PARENT);

    expect(button.exists()).toBe(true);
    expect(button.attributes("aria-label")).toBe("blockActions.selectSection");
    expect(button.attributes("title")).toBe("blockActions.selectSection");
  });

  it("does not render on a top-level block, which has no parent", () => {
    expect(mountWrapper(false).find(SELECT_PARENT).exists()).toBe(false);
  });

  it("sits between the grip and duplicate in the bar", () => {
    const labels = mountWrapper(true)
      .findAll(".tpl-block-actions button")
      .map((b) => b.attributes("aria-label"));

    expect(labels).toEqual([
      "blockActions.drag",
      "blockActions.selectSection",
      "blockActions.duplicate",
      "blockActions.delete",
    ]);
  });

  it("emits select-parent without also selecting the block itself", async () => {
    const wrapper = mountWrapper(true);

    await wrapper.find(SELECT_PARENT).trigger("click");

    expect(wrapper.emitted("select-parent")).toHaveLength(1);
    expect(wrapper.emitted("select")).toBeUndefined();
  });
});

/**
 * The section's own wrapper around the real SectionBlock, the way Canvas
 * renders a top-level section, so the section's bar can mount once it is
 * selected.
 */
function mountSectionTree(
  opts: {
    lockedBy?: string | null;
    readOnly?: Ref<boolean>;
  } = {},
) {
  const title = createTitleBlock({ content: "<p>Fills it</p>", level: 2 });
  const paragraph = createParagraphBlock({ content: "<p>Body</p>" });
  const section = createSectionBlock({
    columns: "1",
    children: [[title, paragraph]],
  }) as SectionBlockType;
  const content = createDefaultTemplateContent();
  content.blocks = [section];
  const editor = useEditor({ content });
  editor.selectBlock(paragraph.id);

  const Host = defineComponent({
    setup: () => () =>
      h(
        BlockWrapper,
        {
          block: section,
          isSelected: editor.state.selectedBlockId === section.id,
        },
        { default: () => h(SectionBlock, { block: section, viewport: "desktop" }) },
      ),
  });

  const wrapper = mountEditor(Host, {
    attachTo: document.body,
    provides: {
      [EDITOR_KEY]: editor,
      // Absent unless a test sets it, so preview falls back to the editor's flag.
      ...(opts.readOnly ? { [READ_ONLY_SURFACE_KEY]: opts.readOnly } : {}),
      [CAPABILITIES_KEY]: {
        collaboration: {
          agentHighlightOf: () => null,
          lockOf: (id: string) =>
            opts.lockedBy && id === section.id
              ? { blockId: id, holder: { name: opts.lockedBy, color: "#2563eb" } }
              : null,
        },
      },
    },
  } as never);
  return { wrapper, editor, section, paragraph };
}

describe("SectionBlock selects itself from a child's bar", () => {
  it("selects the section and moves focus to the section's grip", async () => {
    const { wrapper, editor, section } = mountSectionTree();

    await wrapper.find(SELECT_PARENT).trigger("click");
    await nextTick();
    await flushPromises();

    expect(editor.state.selectedBlockId).toBe(section.id);
    // The section's bar replaced the child's, so no child offers the button.
    expect(wrapper.find(SELECT_PARENT).exists()).toBe(false);
    const grip = document.querySelector(
      `[data-block-id="${section.id}"] > .tpl-block-actions .tpl-block-btn`,
    );
    expect(grip).not.toBeNull();
    expect(document.activeElement).toBe(grip);
  });

  it("refuses while another collaborator holds the section's lock", async () => {
    const { wrapper, editor, paragraph } = mountSectionTree({ lockedBy: "Ada" });

    await wrapper.find(SELECT_PARENT).trigger("click");
    await flushPromises();

    expect(editor.state.selectedBlockId).toBe(paragraph.id);
  });

  it("refuses on a read-only surface", async () => {
    const { wrapper, editor, paragraph } = mountSectionTree({
      readOnly: ref(true),
    });

    await wrapper.find(SELECT_PARENT).trigger("click");
    await flushPromises();

    expect(editor.state.selectedBlockId).toBe(paragraph.id);
  });

  it("refuses in preview mode", async () => {
    const { wrapper, editor, paragraph } = mountSectionTree();
    const child = wrapper.findAllComponents(BlockWrapper)[2];
    // Entering preview deselects; reselect so a refusal is observable.
    editor.setPreviewMode(true);
    editor.selectBlock(paragraph.id);

    child.vm.$emit("select-parent");
    await flushPromises();

    expect(editor.state.selectedBlockId).toBe(paragraph.id);
  });
});
