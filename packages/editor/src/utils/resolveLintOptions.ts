import type { LintOptions } from "@templatical/quality";
import type { EditorLintOptions } from "../index";
import type { TemplateContent } from "@templatical/types";

/**
 * Build the `LintOptions` object the editor passes to the lint composable.
 *
 * In editor mode messageLocale matches the editor UI locale, and
 * contentLocale matches the active template language.
 * Headless callers (`lintAccessibility(...)` / `lintStructure(...)` directly)
 * keep full control.
 */
export function resolveLintOptions(config: {
  uiLocale?: string;
  lint?: false | EditorLintOptions;
  contentLocale?: string;
  content?: Pick<TemplateContent, "settings">;
  chrome?: { mobileOverrides?: boolean };
}): LintOptions {
  const contentLocale = config.contentLocale ?? config.content?.settings.locale;
  const lint = config.lint || undefined;
  return {
    ...lint,
    messageLocale: config.uiLocale,
    ...(contentLocale !== undefined ? { contentLocale } : {}),
    ...(config.chrome?.mobileOverrides === false
      ? {
          rules: {
            ...lint?.rules,
            "structure.mobile-override-ignored": "off" as const,
          },
        }
      : {}),
  };
}
