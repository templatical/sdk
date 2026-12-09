// @vitest-environment happy-dom
import "./dom-stubs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  createSectionBlock,
  createSlotBlock,
  createTitleBlock,
  createWrapperBlock,
} from "@templatical/types";
import Editor from "../src/Editor.vue";
import { useFonts } from "../src/composables";
import { loadTranslations } from "../src/i18n";

/**
 * The test-email dialog's preview renders sections like the canvas's Preview
 * mode, with no editing chrome, while the editor behind it is in edit mode
 * (#1432). Sections reach the preview through the block registry as the
 * canvas's own `SectionBlock`, so the preview surface, not the editor's
 * `previewMode`, has to switch the chrome off — at the top level and inside an
 * `init({ layout })` band alike.
 */
let wrapper: VueWrapper | undefined;
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

const HIDDEN_TEXT = "Mobile only";

async function mountWithDialog(withLayout: boolean) {
  const content = createDefaultTemplateContent(undefined, { locale: "en" });
  content.blocks = [
    createSectionBlock({
      columns: "1",
      // A hero with no image yet: an editable section shows its hint.
      hero: { height: "image", verticalAlign: "middle" },
      children: [
        [
          createParagraphBlock({ content: "<p>Body copy</p>" }),
          // Hidden on desktop: an editable section keeps it (dimmed), a preview
          // drops it, as the sent email does.
          createParagraphBlock({
            content: `<p>${HIDDEN_TEXT}</p>`,
            visibility: { desktop: false, mobile: true },
          }),
        ],
      ],
    }),
  ];
  const layout = createDefaultTemplateContent(undefined, { locale: "en" });
  layout.blocks = [
    createWrapperBlock({
      children: [
        createSlotBlock(),
        createSectionBlock({
          columns: "1",
          children: [[createTitleBlock({ content: "<p>Footer note</p>" })]],
        }),
      ],
    }),
  ];

  wrapper = mount(Editor, {
    props: {
      config: {
        container: document.createElement("div"),
        content,
        ...(withLayout ? { layout } : {}),
        testEmail: { send: vi.fn() },
      },
      translations: await loadTranslations("en"),
      fontsManager: useFonts(undefined),
    } as never,
    global: { stubs: { teleport: true } },
    attachTo: document.body,
  });
  await flushPromises();
  await wrapper.get('[data-testid="test-email-trigger"]').trigger("click");
  // The dialog is two lazy chunks deep (panel, then modal).
  await vi.waitFor(
    () => {
      expect(
        wrapper!.find('[data-testid="block-preview-canvas"]').exists(),
      ).toBe(true);
    },
    { timeout: 10_000 },
  );
  await flushPromises();
  return {
    preview: wrapper.get('[data-testid="block-preview-canvas"]'),
    canvas: wrapper.get('[data-testid="canvas-wrapper"]'),
  };
}

function expectChromeFree(preview: ReturnType<VueWrapper["get"]>) {
  expect(preview.text()).toContain("Body copy");
  // The preview-mode rules (`styles/index.css`) hide outlines, badges and
  // action bars under this class; every block in the preview sits inside it.
  expect(preview.classes()).toContain("tpl-preview-mode");
  expect(preview.findAll(".tpl-block").length).toBeGreaterThan(0);
  expect(preview.findAll('[data-testid="hero-image-hint"]')).toHaveLength(0);
  expect(preview.text()).not.toContain(HIDDEN_TEXT);
}

describe("test-email preview chrome (#1432)", () => {
  it("renders sections inside a layout band without editing chrome", async () => {
    const { preview } = await mountWithDialog(true);

    expect(preview.find('[data-testid="layout-wrapper"]').exists()).toBe(true);
    expect(preview.text()).toContain("Footer note");
    expectChromeFree(preview);
  });

  it("renders a top-level section without editing chrome when no layout is set", async () => {
    const { preview } = await mountWithDialog(false);

    expect(preview.find('[data-testid="layout-wrapper"]').exists()).toBe(false);
    expectChromeFree(preview);
  });

  it("leaves the editing canvas behind the dialog editable", async () => {
    // Positive control: the same section draws its hint and keeps the
    // desktop-hidden block on the canvas, so the preview assertions above
    // can't pass because the chrome is missing everywhere.
    const { canvas } = await mountWithDialog(false);

    expect(canvas.findAll('[data-testid="hero-image-hint"]')).toHaveLength(1);
    expect(canvas.text()).toContain(HIDDEN_TEXT);
    expect(canvas.find(".tpl-preview-mode").exists()).toBe(false);
  });
});
