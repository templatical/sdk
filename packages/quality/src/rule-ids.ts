/** Shipped rule ids. Keep in sync with the runtime rule arrays (guarded by a test). */
export const RULE_IDS = [
  "a11y.button-low-contrast",
  "a11y.button-touch-target",
  "a11y.button-vague-label",
  "a11y.heading-empty",
  "a11y.heading-multiple-h1",
  "a11y.heading-skip-level",
  "a11y.img-alt-is-filename",
  "a11y.img-alt-too-long",
  "a11y.img-decorative-needs-empty-alt",
  "a11y.img-linked-no-context",
  "a11y.img-missing-alt",
  "a11y.link-empty",
  "a11y.link-href-empty",
  "a11y.link-nested-anchor",
  "a11y.link-target-blank-no-rel",
  "a11y.link-vague-text",
  "a11y.missing-preheader",
  "a11y.social-icon-missing-alt",
  "a11y.text-all-caps",
  "a11y.text-justified",
  "a11y.text-low-contrast",
  "a11y.text-too-small",
  "compat.css-at-import",
  "compat.css-background-image",
  "compat.css-display-flex",
  "compat.css-display-grid",
  "compat.css-float",
  "compat.css-max-width",
  "compat.css-position",
  "compat.css-variables",
  "compat.css-width",
  "compat.gmail-clipping",
  "compat.html-audio",
  "compat.html-form",
  "compat.html-iframe",
  "compat.html-link",
  "compat.html-object",
  "compat.html-script",
  "compat.html-style",
  "compat.html-svg",
  "compat.html-video",
  "compat.image-base64",
  "deliverability.ip-address-url",
  "deliverability.link-text-domain-mismatch",
  "deliverability.low-text",
  "deliverability.url-shortener",
  "link.javascript-protocol",
  "link.localhost-or-staging",
  "link.malformed-mailto",
  "link.malformed-tel",
  "link.relative-url",
  "link.unsupported-protocol",
  "localization.merge-tags-differ",
  "localization.stale",
  "localization.untranslated",
  "structure.color-alpha",
  "structure.color-invalid",
  "structure.color-non-canonical",
  "structure.column-widths-ignored",
  "structure.duplicate-block-id",
  "structure.empty-column",
  "structure.empty-section",
  "structure.hero-not-applied",
  "structure.mobile-override-ignored",
  "structure.nested-background-image",
  "structure.nested-section",
  "structure.section-column-mismatch",
  "structure.social-icon-missing-image",
  "structure.table-row-span-mismatch",
  "structure.wrapper-color-over-background-image",
] as const satisfies readonly RuleId[];

export type RuleId =
  | "a11y.button-low-contrast"
  | "a11y.button-touch-target"
  | "a11y.button-vague-label"
  | "a11y.heading-empty"
  | "a11y.heading-multiple-h1"
  | "a11y.heading-skip-level"
  | "a11y.img-alt-is-filename"
  | "a11y.img-alt-too-long"
  | "a11y.img-decorative-needs-empty-alt"
  | "a11y.img-linked-no-context"
  | "a11y.img-missing-alt"
  | "a11y.link-empty"
  | "a11y.link-href-empty"
  | "a11y.link-nested-anchor"
  | "a11y.link-target-blank-no-rel"
  | "a11y.link-vague-text"
  | "a11y.missing-preheader"
  | "a11y.social-icon-missing-alt"
  | "a11y.text-all-caps"
  | "a11y.text-justified"
  | "a11y.text-low-contrast"
  | "a11y.text-too-small"
  | "compat.css-at-import"
  | "compat.css-background-image"
  | "compat.css-display-flex"
  | "compat.css-display-grid"
  | "compat.css-float"
  | "compat.css-max-width"
  | "compat.css-position"
  | "compat.css-variables"
  | "compat.css-width"
  | "compat.gmail-clipping"
  | "compat.html-audio"
  | "compat.html-form"
  | "compat.html-iframe"
  | "compat.html-link"
  | "compat.html-object"
  | "compat.html-script"
  | "compat.html-style"
  | "compat.html-svg"
  | "compat.html-video"
  | "compat.image-base64"
  | "deliverability.ip-address-url"
  | "deliverability.link-text-domain-mismatch"
  | "deliverability.low-text"
  | "deliverability.url-shortener"
  | "link.javascript-protocol"
  | "link.localhost-or-staging"
  | "link.malformed-mailto"
  | "link.malformed-tel"
  | "link.relative-url"
  | "link.unsupported-protocol"
  | "localization.merge-tags-differ"
  | "localization.stale"
  | "localization.untranslated"
  | "structure.color-alpha"
  | "structure.color-invalid"
  | "structure.color-non-canonical"
  | "structure.column-widths-ignored"
  | "structure.duplicate-block-id"
  | "structure.empty-column"
  | "structure.empty-section"
  | "structure.hero-not-applied"
  | "structure.mobile-override-ignored"
  | "structure.nested-background-image"
  | "structure.nested-section"
  | "structure.section-column-mismatch"
  | "structure.social-icon-missing-image"
  | "structure.table-row-span-mismatch"
  | "structure.wrapper-color-over-background-image";

type AssertNever<T extends never> = T;
type _RuleIdsStayInRuntimeList = AssertNever<
  Exclude<RuleId, (typeof RULE_IDS)[number]>
>;
export type LintCategory = RuleId extends `${infer Category}.${string}`
  ? Category
  : never;

const knownIds: ReadonlySet<string> = new Set(RULE_IDS);
const warnedIds = new Set<string>();

export function knownRuleOverrides<T>(
  overrides: Record<string, T> | undefined,
): Record<string, T> {
  const known: Record<string, T> = {};
  for (const [id, severity] of Object.entries(overrides ?? {})) {
    if (knownIds.has(id)) known[id] = severity;
    else if (!warnedIds.has(id)) {
      warnedIds.add(id);
      console.warn(`Lint rule "${id}" does not exist; ignoring its override.`);
    }
  }
  return known;
}
