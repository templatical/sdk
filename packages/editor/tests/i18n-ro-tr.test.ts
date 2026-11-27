import { describe, expect, it } from "vitest";
import { plural } from "@templatical/types";
import {
  getSupportedLocales,
  isLocaleSupported,
  loadTranslations,
} from "../src/i18n";
import { localizedContentDefaults } from "../src/i18n/contentDefaults";

describe("Romanian and Turkish editor locales", () => {
  it.each([
    ["ro", "ro-RO", "Salvați"],
    ["tr", "tr-TR", "Kaydet"],
  ])("loads %s by base and regional tag", async (base, regional, save) => {
    expect((await loadTranslations(base)).header.save).toBe(save);
    expect((await loadTranslations(regional)).header.save).toBe(save);
    expect(isLocaleSupported(base)).toBe(true);
    expect(isLocaleSupported(regional)).toBe(true);
    expect(getSupportedLocales()).toContain(base);
  });

  it("uses the Romanian one, few and other block forms", async () => {
    const ro = await loadTranslations("ro");
    const entry = ro.savedBlocks.blockCount;
    expect(plural(entry, 1, "ro")).toBe("1 bloc");
    expect(plural(entry, 2, "ro")).toBe("2 blocuri");
    expect(plural(entry, 19, "ro")).toBe("19 blocuri");
    expect(plural(entry, 20, "ro")).toBe("20 de blocuri");
    expect(plural(entry, 101, "ro")).toBe("101 blocuri");
  });

  it("keeps the Turkish noun singular after numerals", async () => {
    const tr = await loadTranslations("tr");
    const entry = tr.savedBlocks.blockCount;
    expect(plural(entry, 1, "tr")).toBe("1 blok");
    expect(plural(entry, 5, "tr")).toBe("5 blok");
  });

  it("uses locale text for recipient-facing defaults", () => {
    expect(localizedContentDefaults("ro-RO").countdown?.expiredMessage).toBe(
      "Această ofertă a expirat",
    );
    expect(localizedContentDefaults("tr-TR").video?.alt).toBe("Video");
  });

  it("uses consistent Romanian directions and formal actions", async () => {
    const ro = await loadTranslations("ro");
    expect(ro.blockSettings.cornerTopRight).toBe("Sus dreapta");
    expect(ro.blockSettings.cancelCondition).toBe("Anulați");
    expect(ro.blockDefaults.button).toBe("Faceți clic aici");
  });

  it("uses Turkish image and chat terms in editor copy", async () => {
    const tr = await loadTranslations("tr");
    expect(tr.image.imageUrl).toBe("Görsel URL'si");
    expect(tr.ai.errors.historyError).toBe(
      "Sohbet yüklenemedi. Tekrar deneyin.",
    );
    expect(tr.localization.translating).toBe("Çevriliyor: {done}/{total}…");
    expect(tr.titleEditor.addLink).toBe("Bağlantı ekle");
  });
});
