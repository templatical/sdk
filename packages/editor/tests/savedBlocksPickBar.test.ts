// @vitest-environment happy-dom
import "./dom-stubs";
import { describe, expect, it } from "vitest";
import SavedBlocksPickBar from "../src/components/SavedBlocksPickBar.vue";
import { TRANSLATIONS_KEY, UI_LOCALE_KEY } from "../src/keys";
import en from "../src/i18n/locales/en";
import pl from "../src/i18n/locales/pl";
import { mountEditor } from "./helpers/mount";

function countText(
  count: number,
  translations: typeof en,
  locale?: string,
): string {
  const wrapper = mountEditor(SavedBlocksPickBar, {
    props: { count },
    provides: {
      [TRANSLATIONS_KEY]: translations,
      ...(locale === undefined ? {} : { [UI_LOCALE_KEY]: locale }),
    },
  });
  const text = wrapper.get('[data-testid="saved-blocks-pick-count"]').text();
  wrapper.unmount();
  return text;
}

describe("SavedBlocksPickBar count", () => {
  it("uses the English singular and plural forms", () => {
    expect(countText(1, en, "en")).toBe("1 block selected");
    expect(countText(2, en, "en")).toBe("2 blocks selected");
  });

  it("follows the UI locale's plural rules", () => {
    expect(countText(1, pl, "pl")).toBe(
      pl.savedBlocks.pickCount.one.replace("{count}", "1"),
    );
    expect(countText(2, pl, "pl")).toBe(
      pl.savedBlocks.pickCount.few!.replace("{count}", "2"),
    );
    expect(countText(5, pl, "pl")).toBe(
      pl.savedBlocks.pickCount.many!.replace("{count}", "5"),
    );
    // Polish few and many differ, so a locale that never reached plural()
    // would render the same form for 2 and 5.
    expect(countText(2, pl, "pl")).not.toBe(
      countText(5, pl, "pl").replace("5", "2"),
    );
  });

  it("falls back to English plural rules with no UI locale", () => {
    expect(countText(1, en)).toBe("1 block selected");
    expect(countText(3, en)).toBe("3 blocks selected");
  });
});
