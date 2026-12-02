// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import type { MediaAsset } from "@templatical/types";
import MediaReplaceModal from "../src/components/media/MediaReplaceModal.vue";
import de from "../src/i18n/locales/de";
import { TRANSLATIONS_KEY, UI_LOCALE_KEY } from "../src/keys";
import { ref } from "vue";

function createAsset(overrides: Partial<MediaAsset> = {}): MediaAsset {
  return {
    id: "hero",
    url: "https://cdn.example.com/hero.jpg",
    filename: "hero.jpg",
    mimeType: "image/jpeg",
    size: 2048,
    ...overrides,
  };
}

const wrappers: VueWrapper[] = [];

function buttonByText(label: string): HTMLButtonElement {
  const match = Array.from(document.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === label,
  );
  if (!match) {
    throw new Error(`button "${label}" not found`);
  }
  return match;
}

function mountReplace(
  overrides: {
    item?: MediaAsset | null;
    visible?: boolean;
    usageInfo?: { templateCount: number; templateNames: string[] } | null;
    isReplacing?: boolean;
    error?: string | null;
  } = {},
  provides: Record<symbol, unknown> = {},
): VueWrapper {
  const wrapper = mount(MediaReplaceModal, {
    props: {
      visible: overrides.visible ?? true,
      item: overrides.item === undefined ? createAsset() : overrides.item,
      usageInfo: overrides.usageInfo ?? null,
      isReplacing: overrides.isReplacing ?? false,
      error: overrides.error ?? null,
    },
    attachTo: document.body,
    global: {
      provide: provides,
      stubs: {
        Transition: {
          inheritAttrs: false,
          setup(
            _props: unknown,
            { slots }: { slots: { default?: () => unknown } },
          ) {
            return () => slots.default?.();
          },
        },
      },
    },
  });
  wrappers.push(wrapper);
  return wrapper;
}

afterEach(() => {
  vi.restoreAllMocks();
  while (wrappers.length) {
    wrappers.pop()?.unmount();
  }
  document.body.innerHTML = "";
});

describe("MediaReplaceModal", () => {
  it("keeps Replace disabled until a file is chosen, then emits that file", async () => {
    const wrapper = mountReplace();
    await flushPromises();

    const replace = buttonByText("Replace");
    expect(replace.disabled).toBe(true);

    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(input.accept).toBe(".jpg");

    const file = new File(["bytes"], "hero.jpg", { type: "image/jpeg" });
    Object.defineProperty(input, "files", { value: { 0: file, length: 1 } });
    await input.dispatchEvent(new Event("change", { bubbles: true }));
    await flushPromises();

    expect(replace.disabled).toBe(false);
    replace.click();
    await flushPromises();
    expect(wrapper.emitted("replace")).toEqual([[file]]);
  });

  it("names the required extension from a filename without one as *", async () => {
    mountReplace({
      item: createAsset({ filename: "hero" }),
    });
    await flushPromises();
    expect(
      document.querySelector<HTMLInputElement>('input[type="file"]')!.accept,
    ).toBe("*");
  });

  it("warns when the file is used in templates", async () => {
    mountReplace({
      usageInfo: { templateCount: 3, templateNames: ["Welcome"] },
    });
    await flushPromises();
    // Promises nothing about references: a provider may give the new file a
    // new URL, leaving templates on the old one.
    expect(document.body.textContent).toContain(
      "This file is used in 3 templates. Check them after replacing it.",
    );
    expect(document.body.textContent).not.toContain("update all references");
  });

  it.each([
    [
      1,
      "Diese Datei wird in 1 Vorlage verwendet. Prüfen Sie sie nach dem Ersetzen.",
    ],
    [
      3,
      "Diese Datei wird in 3 Vorlagen verwendet. Prüfen Sie diese nach dem Ersetzen.",
    ],
  ])(
    "uses the exact German replacement warning for %i uses",
    async (count, expected) => {
      const locale = ref("de");
      const rules = vi.spyOn(Intl, "PluralRules");
      mountReplace(
        { usageInfo: { templateCount: count, templateNames: [] } },
        {
          [TRANSLATIONS_KEY]: ref(de),
          [UI_LOCALE_KEY]: locale,
        },
      );
      await flushPromises();
      const warning = Array.from(document.querySelectorAll("p")).find((node) =>
        node.textContent?.includes("Diese Datei wird in"),
      );
      expect(warning?.textContent?.trim()).toBe(expected);
      expect(rules).toHaveBeenCalledWith("de");
    },
  );

  it("surfaces a replace error on the file input", async () => {
    mountReplace({ error: "too large" });
    await flushPromises();
    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(
      "tpl-media-replace-error",
    );
    expect(
      document.querySelector("#tpl-media-replace-error")?.textContent,
    ).toContain("too large");
  });

  it("closes on Escape and Cancel", async () => {
    const wrapper = mountReplace();
    await flushPromises();

    document
      .querySelector('[role="dialog"]')!
      .parentElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    await flushPromises();
    expect(wrapper.emitted("close")).toHaveLength(1);

    buttonByText("Cancel").click();
    expect(wrapper.emitted("close")!.length).toBe(2);
  });

  it("does not close on Escape or the backdrop while a replace is in flight", async () => {
    const wrapper = mountReplace({ isReplacing: true });
    await flushPromises();

    const overlay = document.querySelector('[role="dialog"]')!.parentElement!;
    overlay.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    overlay.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await flushPromises();

    expect(buttonByText("Cancel").disabled).toBe(true);
    expect(wrapper.emitted("close")).toBeUndefined();

    await wrapper.setProps({ isReplacing: false });
    overlay.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await flushPromises();
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("clears the chosen file when the dialog closes", async () => {
    const wrapper = mountReplace();
    await flushPromises();

    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(["bytes"], "hero.jpg", { type: "image/jpeg" });
    Object.defineProperty(input, "files", {
      value: { 0: file, length: 1 },
      configurable: true,
    });
    await input.dispatchEvent(new Event("change", { bubbles: true }));
    await flushPromises();

    expect(buttonByText("Replace").disabled).toBe(false);

    await wrapper.setProps({ visible: false });
    await flushPromises();
    await wrapper.setProps({ visible: true });
    await flushPromises();

    expect(buttonByText("Replace").disabled).toBe(true);
  });
});
