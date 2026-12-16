// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { registerHexColorPicker } from "../src/utils/registerHexColorPicker";
import ColorPicker from "../src/components/ColorPicker.vue";
import { mountEditor } from "./helpers/mount";

describe("hex-color-picker registration", () => {
  it("keeps the existing definition when registration runs twice and still mounts", async () => {
    class ExistingPicker extends HTMLElement {}
    customElements.define("hex-color-picker", ExistingPicker);
    const original = customElements.get("hex-color-picker");
    expect(original).toBe(ExistingPicker);
    expect(() => {
      registerHexColorPicker();
      registerHexColorPicker();
    }).not.toThrow();
    expect(customElements.get("hex-color-picker")).toBe(original);

    const wrapper = mountEditor(ColorPicker, {
      props: { modelValue: "#123456" },
    });
    await wrapper.get("button").trigger("click");
    expect(wrapper.get("hex-color-picker").element).toBeInstanceOf(original!);
    wrapper.unmount();
  });
});
