// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import ColorPicker from "../src/components/ColorPicker.vue";
import { mountEditor } from "./helpers/mount";

describe("host color picker loaded first", () => {
  it("does not affect the editor's picker or its color changes", async () => {
    class HostPicker extends HTMLElement {}
    customElements.define("hex-color-picker", HostPicker);

    const wrapper = mountEditor(ColorPicker, {
      props: { modelValue: "#123456" },
    });
    await wrapper.get("button").trigger("click");
    const picker = wrapper.get("tpl-hex-color-picker");
    expect(picker.element).toBeInstanceOf(customElements.get("tpl-hex-color-picker")!);
    expect(picker.element).not.toBeInstanceOf(HostPicker);
    expect(customElements.get("hex-color-picker")).toBe(HostPicker);
    picker.element.dispatchEvent(
      new CustomEvent("color-changed", { detail: { value: "#3366cc" } }),
    );
    expect(wrapper.emitted("update:modelValue")).toEqual([["#3366cc"]]);
    wrapper.unmount();
  });
});
