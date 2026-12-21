// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { registerHexColorPicker } from "../src/utils/registerHexColorPicker";
import ColorPicker from "../src/components/ColorPicker.vue";
import { mountEditor } from "./helpers/mount";

describe("color picker registration", () => {
  it("leaves the generic tag available for a host that loads vanilla-colorful later", () => {
    const wrapper = mountEditor(ColorPicker, { props: { modelValue: "#123456" } });
    expect(customElements.get("tpl-hex-color-picker")).toBeDefined();
    class HostPicker extends HTMLElement {}
    expect(customElements.get("hex-color-picker")).toBeUndefined();
    expect(() => customElements.define("hex-color-picker", HostPicker)).not.toThrow();
    expect(customElements.get("hex-color-picker")).toBe(HostPicker);
    wrapper.unmount();
  });

  it("registers the private tag once across repeated mounts", () => {
    const mounted = mountEditor(ColorPicker, { props: { modelValue: "#123456" } });
    mounted.unmount();
    const original = customElements.get("tpl-hex-color-picker");
    expect(original).toBeDefined();
    const define = vi.spyOn(customElements, "define");
    try {
      registerHexColorPicker();
      const first = mountEditor(ColorPicker, { props: { modelValue: "#123456" } });
      first.unmount();
      registerHexColorPicker();
      const second = mountEditor(ColorPicker, { props: { modelValue: "#123456" } });
      second.unmount();
      expect(customElements.get("tpl-hex-color-picker")).toBe(original);
      expect(define).not.toHaveBeenCalled();
    } finally {
      define.mockRestore();
    }
  });
});
