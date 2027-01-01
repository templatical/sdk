---
description: LintOptions uses the rule-prefix categories (a11y, structure, link, deliverability, compat, localization), one full-ID rules map, and messageLocale for diagnostic language; the editor accepts false or EditorLintOptions, whose references option controls the Learn more links.
---

# Options

`lintTemplate(content, options?)` and every per-category `lint*` function accept the same `LintOptions`. Rule overrides belong in one top-level `rules` map, keyed by complete rule ID.

```ts
interface LintOptions {
  disabled?: boolean;
  messageLocale?: string;
  contentLocale?: string;
  customBlocks?: CustomBlockDefinition[];
  mergeTagSyntax?: SyntaxPresetName | SyntaxPreset;
  rules?: Partial<Record<RuleId, Severity>>;
  a11y?: false | A11yLintOptions;
  structure?: false | StructureLintOptions;
  link?: false | LinkLintOptions;
  deliverability?: false | DeliverabilityLintOptions;
  compat?: false | CompatLintOptions;
  localization?: false | LocalizationLintOptions;
}

type Severity = "error" | "warning" | "info" | "off";
type LintCategory =
  "a11y" | "structure" | "link" | "deliverability" | "compat" | "localization";
```

`RuleId` is the exported union of all shipped rule IDs. `LintIssue.category` is required and equals the prefix of `LintIssue.ruleId`. A runtime override for an unknown ID is ignored and logs one warning per unknown ID per process.

## `rules`

The map applies to `lintTemplate` and each per-category function. Set a severity to `"off"` to suppress that rule. A category set to `false` disables all its rules.

```ts
import { lintTemplate } from "@templatical/quality";
import { createDefaultTemplateContent } from "@templatical/types";

const content = createDefaultTemplateContent();
const issues = lintTemplate(content, {
  rules: {
    "a11y.img-missing-alt": "warning",
    "structure.empty-column": "info",
    "link.localhost-or-staging": "error",
    "deliverability.low-text": "off",
    "compat.css-display-flex": "off",
    "localization.untranslated": "warning",
  },
});
```

The rule catalogs list default severities. [Severity and fixes](./severity-and-fixes) explains the issue and fix contract.

## `messageLocale` and `contentLocale`

`messageLocale` selects diagnostic language and defaults to `"en"`; unbundled languages fall back to English. `contentLocale` selects the content language projected by `lintTemplate` and defaults to `content.settings.locale`. The editor sets both itself: its UI `uiLocale` supplies `messageLocale`, and the active template language supplies `contentLocale`. Host applications cannot pass these fields through `init({ lint })`.

```ts
import { lintTemplate } from "@templatical/quality";
import { createDefaultTemplateContent } from "@templatical/types";

const content = createDefaultTemplateContent();
content.settings.locales = ["de"];
lintTemplate(content, { messageLocale: "en", contentLocale: "de" });
```

Vague-text dictionaries contain phrases from every registered language; `messageLocale` does not limit matching. An unknown content language throws `SdkError` with code `unknown_locale`. `customBlocks` supplies definitions for localization text discovery, and `mergeTagSyntax` selects the syntax for merge-tag comparisons (default: Liquid). The editor supplies both.

## Categories and thresholds

| Key              | Options type                | Extra fields                                                                  | Default                           |
| ---------------- | --------------------------- | ----------------------------------------------------------------------------- | --------------------------------- |
| `a11y`           | `A11yLintOptions`           | `thresholds?: Partial<LintThresholds>`                                        | enabled                           |
| `structure`      | `StructureLintOptions`      | none                                                                          | enabled                           |
| `link`           | `LinkLintOptions`           | `nonProductionHosts?: string[]`                                               | enabled                           |
| `deliverability` | `DeliverabilityLintOptions` | `thresholds?: Partial<DeliverabilityThresholds>`; `shortenerHosts?: string[]` | enabled                           |
| `compat`         | `CompatLintOptions`         | `thresholds?: Partial<CompatibilityThresholds>`                               | enabled                           |
| `localization`   | `LocalizationLintOptions`   | none                                                                          | enabled for non-default languages |

Every category accepts `false` to disable it. `a11y.thresholds` defaults are `altMaxLength: 125`, `minFontSize: 14`, `allCapsMinLength: 20`, and `minTouchTargetPx: 44`. `deliverability.thresholds.minTextLength` defaults to `200`. `compat.thresholds.maxHtmlBytes` defaults to `92_160` bytes for `lintCompiledHtml`. Partial thresholds preserve the other defaults.

`link.nonProductionHosts` replaces the default host patterns. `*` matches any run of characters, including dots; patterns are anchored and case-insensitive. `deliverability.shortenerHosts` replaces `DEFAULT_SHORTENER_HOSTS`; spread that constant to extend it.

```ts
import { lintTemplate } from "@templatical/quality";
import { createDefaultTemplateContent } from "@templatical/types";

const content = createDefaultTemplateContent();
lintTemplate(content, {
  a11y: { thresholds: { minFontSize: 16 } },
  link: { nonProductionHosts: ["*.preview.*"] },
  deliverability: { thresholds: { minTextLength: 250 } },
  compat: { thresholds: { maxHtmlBytes: 92_160 } },
});
```

## `localization`

Enabled by default for non-default language versions. Set `localization: false` to suppress these checks, or override a rule's severity in the top-level `rules` map. `lintLocalization(content, options?)` is exported for targeted checks; prefer `lintTemplate`, which lints the projection and every category.

| Rule | Default | Meaning |
| --- | --- | --- |
| `localization.untranslated` | `warning` | A nonempty default text field has no translation |
| `localization.stale` | `warning` | A translated field's `sourceHash` no longer matches the default |
| `localization.merge-tags-differ` | `error` | The translated text's merge-tag multiset differs from the default |

Hidden blocks and their descendants are excluded. The default language produces no localization findings. See [Missing values](/guide/localized-templates#missing-values), [Out-of-date values](/guide/localized-templates#out-of-date-values) and [Merge tags](/guide/localized-templates#merge-tags). `validate --locale` exits 1 on this rule because its severity is `error`. Missing and stale translations stay warnings.

## "Learn more" links {#learn-more-links}

`init({ lint: { references } })` (editor only, since 1.1) controls the "Learn more" link of each issue in the Issues panel, for example to open your own help pages. Its type is `false | ((issue: LintIssue) => string | null)`.

| Value | Link |
| --- | --- |
| omitted | The issue's own `reference`, the rule's section in the [help pages](/help/) |
| `false` | None, on any issue |
| a function | The URL it returns for that issue; `null` or `""` hides that issue's link |

```ts
import { init } from "@templatical/editor";

const helpPages: Record<string, string> = {
  "a11y.img-missing-alt": "https://help.example.com/alt-text",
};

await init({
  container: "#editor",
  lint: { references: (issue) => helpPages[issue.ruleId] ?? null },
});
```

The function is synchronous and runs on every render of the panel, so look the URL up instead of fetching it. If it throws, the link is hidden and `onError` receives the error, once per rule. Headless `lint*` functions don't take this option; read or replace `issue.reference` yourself.

## Disabling lint

Headless callers can set `disabled: true` for a fast empty result. In the editor, pass `init({ container, lint: false })`: the quality package is not imported, and the Issues tab and inline badges do not render. `EditorLintOptions` omits `disabled`, `messageLocale`, `contentLocale`, `customBlocks`, and `mergeTagSyntax`. It adds `references`. Setting every category to `false` also skips the quality import.

## Check it

Run `pnpm --filter @templatical/quality run test` to check rule overrides and category assignments. In an editor instance with `lint: false`, verify that the Issues tab and inline badges are absent. With `references: false`, open the Issues tab and verify that no issue has a "Learn more" link.
