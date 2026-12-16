import { describe, expect, it } from "vitest";
import { resolveLintOptions } from "../src/utils/resolveLintOptions";
import { createDefaultTemplateContent } from "@templatical/types";

describe("resolveLintOptions", () => {
  it("keeps UI messages separate from the active template language", () => {
    expect(
      resolveLintOptions({
        locale: "en",
        contentLocale: "de",
        lint: { locale: "fr", contentLocale: "es" },
      }),
    ).toMatchObject({ locale: "en", contentLocale: "de" });
  });

  it("defaults the content language to the template settings", () => {
    const content = createDefaultTemplateContent();
    content.settings.locale = "de";
    expect(resolveLintOptions({ locale: "en", content })).toMatchObject({
      locale: "en",
      contentLocale: "de",
    });
  });
  it("forces editor locale onto the linter options", () => {
    const out = resolveLintOptions({ locale: "de" });
    expect(out.locale).toBe("de");
  });

  it("ignores lint.locale supplied by the consumer", () => {
    const out = resolveLintOptions({
      locale: "de",
      lint: {
        locale: "en",
        accessibility: { rules: { "a11y.img-missing-alt": "warning" } },
      },
    });
    expect(out.locale).toBe("de");
  });

  it("preserves all other lint options including nested per-tool config", () => {
    const out = resolveLintOptions({
      locale: "de",
      lint: {
        accessibility: {
          rules: { "a11y.img-missing-alt": "warning" },
          thresholds: { minFontSize: 16 },
        },
        links: { nonProductionHosts: ["*.preview.*"] },
        disabled: false,
      },
    });
    expect(out.accessibility).toEqual({
      rules: { "a11y.img-missing-alt": "warning" },
      thresholds: { minFontSize: 16 },
    });
    expect(out.links).toEqual({ nonProductionHosts: ["*.preview.*"] });
    expect(out.disabled).toBe(false);
  });

  it("preserves per-tool false disables", () => {
    const out = resolveLintOptions({
      locale: "en",
      lint: {
        accessibility: false,
        structure: false,
        links: false,
        deliverability: false,
        compatibility: false,
      },
    });
    expect(out.accessibility).toBe(false);
    expect(out.structure).toBe(false);
    expect(out.links).toBe(false);
    expect(out.deliverability).toBe(false);
  });

  it("returns undefined locale when editor locale is unset", () => {
    const out = resolveLintOptions({});
    expect(out.locale).toBeUndefined();
  });

  it("works when lint is omitted entirely", () => {
    const out = resolveLintOptions({ locale: "de" });
    expect(out).toEqual({ locale: "de" });
  });

  it("turns off the mobile override rule when mobile overrides are hidden", () => {
    expect(resolveLintOptions({ mobileOverrides: false })).toEqual({
      locale: undefined,
      structure: { rules: { "structure.mobile-override-ignored": "off" } },
    });
  });

  it("preserves other structure rules and overrides a host severity for the mobile rule", () => {
    const out = resolveLintOptions({
      mobileOverrides: false,
      lint: {
        structure: {
          hostSetting: "kept",
          rules: {
            "structure.mobile-override-ignored": "error",
            "structure.empty-section": "warning",
          },
        } as never,
      },
    });
    expect(out.structure).toEqual({
      hostSetting: "kept",
      rules: {
        "structure.mobile-override-ignored": "off",
        "structure.empty-section": "warning",
      },
    });
  });

  it("keeps a fully disabled structure linter disabled", () => {
    expect(
      resolveLintOptions({ mobileOverrides: false, lint: { structure: false } })
        .structure,
    ).toBe(false);
  });

  it("leaves omitted and true mobileOverrides output unchanged", () => {
    const lint = {
      structure: {
        rules: { "structure.mobile-override-ignored": "error" as const },
      },
    };
    const expected = { ...lint, locale: "en" };
    expect(resolveLintOptions({ locale: "en", lint })).toEqual(expected);
    expect(
      resolveLintOptions({ locale: "en", lint, mobileOverrides: true }),
    ).toEqual(expected);
  });
});
