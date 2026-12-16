import { HexBase } from "vanilla-colorful/lib/entrypoints/hex";

/** Register the picker once per document, even when another bundle already did. */
export function registerHexColorPicker(): void {
  if (
    typeof customElements !== "undefined" &&
    !customElements.get("hex-color-picker")
  ) {
    customElements.define("hex-color-picker", class extends HexBase {});
  }
}
