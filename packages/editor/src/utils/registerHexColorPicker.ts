import { HexBase } from "vanilla-colorful/lib/entrypoints/hex";

/** Register the editor's picker once without claiming vanilla-colorful's public tag. */
export function registerHexColorPicker(): void {
  if (!customElements.get("tpl-hex-color-picker")) {
    customElements.define("tpl-hex-color-picker", class extends HexBase {});
  }
}
