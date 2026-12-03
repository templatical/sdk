import { describe, expect, it } from "vitest";
import { createDefaultTemplateContent } from "../src";

describe("createDefaultTemplateContent", () => {
  it("creates empty template with default settings", () => {
    const content = createDefaultTemplateContent();
    expect(content.blocks).toEqual([]);
    expect(content.settings.width).toBe(600);
    expect(content.settings.backgroundColor).toBe("#ffffff");
    expect(content.settings.fontFamily).toBe("Arial");
  });

  it("accepts custom default font family", () => {
    const content = createDefaultTemplateContent("Helvetica");
    expect(content.settings.fontFamily).toBe("Helvetica");
  });

  it("uses default font family when called with no arguments", () => {
    const content = createDefaultTemplateContent();
    expect(content.settings.fontFamily).toBe("Arial");
  });

  it("accepts empty string as font family", () => {
    const content = createDefaultTemplateContent("");
    expect(content.settings.fontFamily).toBe("");
  });

  it("does not include preheaderText by default", () => {
    const content = createDefaultTemplateContent();
    expect(content.settings.preheaderText).toBeUndefined();
  });

  it("returns independent objects on each call", () => {
    const content1 = createDefaultTemplateContent();
    const content2 = createDefaultTemplateContent();
    content1.blocks.push({
      id: "1",
      type: "text",
      content: "test",
      fontSize: 14,
      color: "#000",
      textAlign: "left",
      fontWeight: "normal",
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    } as any);
    expect(content2.blocks).toEqual([]);
  });

  it("settings object has expected shape", () => {
    const content = createDefaultTemplateContent();
    expect(content.settings).toEqual({
      width: 600,
      backgroundColor: "#ffffff",
      textColor: "#1a1a1a",
      linkUnderline: true,
      fontFamily: "Arial",
      locale: "en",
    });
  });
});

describe("createDefaultTemplateContent with templateDefaults", () => {
  it("applies templateDefaults overrides", () => {
    const content = createDefaultTemplateContent("Arial", {
      width: 640,
      backgroundColor: "#f5f5f5",
    });
    expect(content.settings.width).toBe(640);
    expect(content.settings.backgroundColor).toBe("#f5f5f5");
    expect(content.settings.fontFamily).toBe("Arial");
  });

  it("templateDefaults fontFamily overrides defaultFontFamily parameter", () => {
    const content = createDefaultTemplateContent("Helvetica, sans-serif", {
      fontFamily: "Georgia, serif",
    });
    expect(content.settings.fontFamily).toBe("Georgia, serif");
  });

  it("applies preheaderText from templateDefaults", () => {
    const content = createDefaultTemplateContent("Arial", {
      preheaderText: "Hello world",
    });
    expect(content.settings.preheaderText).toBe("Hello world");
  });

  it("returns defaults when templateDefaults is undefined", () => {
    const content = createDefaultTemplateContent("Arial", undefined);
    expect(content.settings.width).toBe(600);
    expect(content.settings.backgroundColor).toBe("#ffffff");
  });

  it("returns defaults when templateDefaults is empty", () => {
    const content = createDefaultTemplateContent("Arial", {});
    expect(content.settings.width).toBe(600);
    expect(content.settings.backgroundColor).toBe("#ffffff");
  });

  it("only overrides specified properties", () => {
    const content = createDefaultTemplateContent("Arial", {
      width: 700,
    });
    expect(content.settings.width).toBe(700);
    expect(content.settings.backgroundColor).toBe("#ffffff");
    expect(content.settings.fontFamily).toBe("Arial");
  });

  it("copies nested templateDefaults so later templates stay independent", () => {
    const defaults = {
      locales: ["de"],
      l10n: {
        de: { text: { preheaderText: { value: "Hallo", sourceHash: "h1" } } },
      },
    };
    const first = createDefaultTemplateContent("Arial", defaults);
    const second = createDefaultTemplateContent("Arial", defaults);

    first.settings.locales!.push("fr");
    first.settings.l10n!.de.text!.preheaderText.value = "Bonjour";

    expect(second.settings.locales).toEqual(["de"]);
    expect(second.settings.l10n).toEqual({
      de: { text: { preheaderText: { value: "Hallo", sourceHash: "h1" } } },
    });
    expect(defaults.locales).toEqual(["de"]);
    expect(defaults.l10n.de.text.preheaderText.value).toBe("Hallo");
    expect(
      createDefaultTemplateContent("Arial", defaults).settings.locales,
    ).toEqual(["de"]);
  });
});
