import {
  formatMessage,
  getMessages as getA11yMessages,
  type MessageMap,
} from "./accessibility/messages";
import {
  formatCompatibilityMessage,
  getCompatibilityMessages,
  type CompatibilityMessageMap,
} from "./compatibility/messages";
import {
  formatDeliverabilityMessage,
  getDeliverabilityMessages,
  type DeliverabilityMessageMap,
} from "./deliverability/messages";
import {
  formatLinkMessage,
  getLinkMessages,
  type LinkMessageMap,
} from "./links/messages";
import {
  formatLocalizationMessage,
  getLocalizationMessages,
  type LocalizationMessageMap,
} from "./localization/messages";
import {
  formatStructureMessage,
  getStructureMessages,
  type StructureMessageMap,
} from "./structure/messages";

type CompatFeatures = CompatibilityMessageMap["features"];
type CompatHand = CompatibilityMessageMap["hand"];

/** Feature slugs (`css-display-flex`) become full rule ids (`compat.css-display-flex`). */
type PrefixedCompatFeatures = {
  [
    Slug in keyof CompatFeatures & string as `compat.${Slug}`
  ]: CompatFeatures[Slug];
};

/**
 * One entry per message id the per-category catalogs key: the rule id, or
 * `<id>.<variant>` when the rule has `messageVariants`. Compatibility's
 * nested `hand` and `features` are flattened onto those ids.
 */
export type QualityMessages = MessageMap &
  StructureMessageMap &
  LinkMessageMap &
  DeliverabilityMessageMap &
  LocalizationMessageMap &
  CompatibilityMessageMap["hand"] & {
    [
      Slug in keyof CompatibilityMessageMap["features"] &
        string as `compat.${Slug}`
    ]: CompatibilityMessageMap["features"][Slug];
  };

function compatibilityRuleMessages(
  map: CompatibilityMessageMap,
): CompatHand & PrefixedCompatFeatures {
  const features = {} as PrefixedCompatFeatures;
  for (const slug of Object.keys(map.features) as (keyof CompatFeatures &
    string)[]) {
    features[`compat.${slug}`] = map.features[slug];
  }
  return { ...map.hand, ...features };
}

/**
 * Localized `{ message, suggestion }` for a rule id. The id's category prefix
 * (`a11y.`, `structure.`, `link.`, `deliverability.`, `compat.`,
 * `localization.`) selects the catalog. `locale` defaults to `en` and falls
 * back to English inside that catalog when the language is not bundled.
 */
export function formatIssueMessage(
  ruleId: string,
  params?: Record<string, string | number>,
  locale = "en",
): { message: string; suggestion: string } {
  if (ruleId.startsWith("a11y."))
    return formatMessage(locale, ruleId as never, params);
  if (ruleId.startsWith("structure."))
    return formatStructureMessage(locale, ruleId as never, params);
  if (ruleId.startsWith("link."))
    return formatLinkMessage(locale, ruleId as never, params);
  if (ruleId.startsWith("deliverability."))
    return formatDeliverabilityMessage(locale, ruleId as never, params);
  if (ruleId.startsWith("compat."))
    return formatCompatibilityMessage(locale, ruleId, params);
  if (ruleId.startsWith("localization."))
    return formatLocalizationMessage(locale, ruleId as never, params);
  throw new Error(`Unknown quality rule id: ${ruleId}`);
}

/**
 * Every category's messages for `locale`, keyed by full rule id (or
 * `<id>.<variant>`). `locale` defaults to `en` and falls back to English
 * inside each catalog when the language is not bundled.
 */
export function getMessages(locale = "en"): QualityMessages {
  return {
    ...getA11yMessages(locale),
    ...getStructureMessages(locale),
    ...getLinkMessages(locale),
    ...getDeliverabilityMessages(locale),
    ...getLocalizationMessages(locale),
    ...compatibilityRuleMessages(getCompatibilityMessages(locale)),
  };
}
