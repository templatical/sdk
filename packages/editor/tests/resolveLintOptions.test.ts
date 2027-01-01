import { describe, expect, it } from "vitest";
import { resolveLintOptions } from "../src/utils/resolveLintOptions";
import { createDefaultTemplateContent } from "@templatical/types";

describe("resolveLintOptions", () => {
  it("sets message language from the editor and content language from the active view", () => {
    expect(resolveLintOptions({ uiLocale: "en", contentLocale: "de" })).toEqual({
      messageLocale: "en",
      contentLocale: "de",
    });
  });

  it("defaults content language to template settings", () => {
    const content = createDefaultTemplateContent();
    content.settings.locale = "de";
    expect(resolveLintOptions({ uiLocale: "en", content })).toEqual({
      messageLocale: "en",
      contentLocale: "de",
    });
  });

  it("preserves host categories, thresholds, hosts and top-level rule overrides", () => {
    expect(
      resolveLintOptions({
        uiLocale: "de",
        lint: {
          a11y: { thresholds: { minFontSize: 16 } },
          link: { nonProductionHosts: ["*.preview.*"] },
          rules: { "a11y.img-missing-alt": "warning" },
        },
      }),
    ).toEqual({
      messageLocale: "de",
      a11y: { thresholds: { minFontSize: 16 } },
      link: { nonProductionHosts: ["*.preview.*"] },
      rules: { "a11y.img-missing-alt": "warning" },
    });
  });

  it("keeps references away from the linter", () => {
    expect(
      resolveLintOptions({
        uiLocale: "en",
        lint: { references: false, rules: { "a11y.img-missing-alt": "off" } },
      }),
    ).toEqual({
      messageLocale: "en",
      rules: { "a11y.img-missing-alt": "off" },
    });
  });

  it("preserves per-category false", () => {
    expect(
      resolveLintOptions({
        lint: {
          a11y: false,
          structure: false,
          link: false,
          deliverability: false,
          compat: false,
          localization: false,
        },
      }),
    ).toEqual({
      messageLocale: undefined,
      a11y: false,
      structure: false,
      link: false,
      deliverability: false,
      compat: false,
      localization: false,
    });
  });

  it("writes the mobile off-switch in top-level rules and wins over the host override", () => {
    expect(
      resolveLintOptions({
        chrome: { mobileOverrides: false },
        lint: {
          structure: false,
          rules: {
            "structure.mobile-override-ignored": "error",
            "a11y.img-missing-alt": "warning",
          },
        },
      }),
    ).toEqual({
      messageLocale: undefined,
      structure: false,
      rules: {
        "structure.mobile-override-ignored": "off",
        "a11y.img-missing-alt": "warning",
      },
    });
  });

  it("leaves mobile override severity alone when mobile overrides are enabled", () => {
    const lint = {
      rules: { "structure.mobile-override-ignored": "error" as const },
    };
    expect(
      resolveLintOptions({ uiLocale: "en", lint, chrome: { mobileOverrides: true } }),
    ).toEqual({ ...lint, messageLocale: "en" });
  });
});
