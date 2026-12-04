// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import type { MediaProvider } from "@templatical/types";

const lifecycle = vi.hoisted(() => ({ unmounted: 0 }));

vi.mock("../src/i18n", () => ({
  loadMediaTranslations: vi.fn(async () => ({})),
}));

vi.mock("../src/standalone/MediaLibrary.vue", async () => {
  const { defineComponent, h, onUnmounted } = await import("vue");
  return {
    default: defineComponent({
      props: ["provider"],
      setup(props) {
        onUnmounted(() => {
          lifecycle.unmounted += 1;
        });
        (props.provider as MediaProvider).list({});
        return () => h("div", "mounted media library");
      },
    }),
  };
});

import { init, unmount } from "../src/standalone/visual";

afterEach(() => {
  unmount();
  document.body.innerHTML = "";
  lifecycle.unmounted = 0;
});

it("tears down a real Vue app when provider.list unmounts it during mount", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const provider = {
    list: vi.fn(() => {
      unmount();
      return Promise.resolve({ items: [] });
    }),
  } as unknown as MediaProvider;

  await expect(init({ container, provider })).rejects.toThrow(
    "Media library init cancelled",
  );

  expect(provider.list).toHaveBeenCalledTimes(1);
  expect(lifecycle.unmounted).toBe(1);
  expect(container.innerHTML).toBe("");
});
