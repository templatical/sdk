// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import { createDefaultTemplateContent } from "@templatical/types";
import Editor from "../src/Editor.vue";
import { useTestEmailFeature } from "../src/composables/useTestEmailFeature";
import { useFonts } from "../src/composables";
import { loadTranslations } from "../src/i18n";

vi.mock("../src/composables/useTestEmailFeature", async () => {
  const actual = await vi.importActual<
    typeof import("../src/composables/useTestEmailFeature")
  >("../src/composables/useTestEmailFeature");
  return { ...actual, useTestEmailFeature: vi.fn(actual.useTestEmailFeature) };
});

let wrapper: VueWrapper | undefined;
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  vi.mocked(useTestEmailFeature).mockClear();
});

describe("Editor test-email locale", () => {
  it("renders attached MJML for the active language shown in the preview", async () => {
    const content = createDefaultTemplateContent();
    content.settings.locale = "en";
    content.settings.locales = ["fr"];
    const renderMjml = vi.fn(
      async (options?: { locale?: string }) =>
        `<mjml>${options?.locale ?? "en"}</mjml>`,
    );
    wrapper = mount(Editor, {
      props: {
        config: {
          container: document.createElement("div"),
          content,
          localization: { locales: ["en", "fr"] },
          testEmail: { send: vi.fn(), includeMjml: true },
        },
        translations: await loadTranslations("en"),
        fontsManager: useFonts(undefined),
        renderMjml,
      } as never,
      global: { stubs: { teleport: true } },
    });
    const exposed = wrapper.vm as unknown as {
      setLocale: (locale: string) => void;
    };
    exposed.setLocale("fr");
    const options = vi.mocked(useTestEmailFeature).mock.calls[0][0];
    await expect(options.renderMjml!()).resolves.toBe("<mjml>fr</mjml>");
    expect(renderMjml).toHaveBeenCalledWith({ locale: "fr" });
    exposed.setLocale("en");
    await expect(options.renderMjml!()).resolves.toBe("<mjml>en</mjml>");
    expect(renderMjml).toHaveBeenLastCalledWith({ locale: "en" });
  });

  it("keeps MJML absent for a direct mount with no render callback", async () => {
    wrapper = mount(Editor, {
      props: {
        config: {
          container: document.createElement("div"),
          content: createDefaultTemplateContent(),
          testEmail: { send: vi.fn(), includeMjml: true },
        },
        translations: await loadTranslations("en"),
        fontsManager: useFonts(undefined),
      } as never,
      global: { stubs: { teleport: true } },
    });
    expect(
      vi.mocked(useTestEmailFeature).mock.calls[0][0].renderMjml,
    ).toBeUndefined();
  });
});
