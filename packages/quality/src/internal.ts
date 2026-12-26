/**
 * Rule model for Templatical's own packages.
 * This entry is not covered by semver.
 */
export { ACCESSIBILITY_RULES } from "./accessibility";
export { STRUCTURE_RULES } from "./structure";
export { LINK_RULES } from "./links";
export { DELIVERABILITY_RULES } from "./deliverability";
export { LOCALIZATION_RULES } from "./localization";
export { COMPATIBILITY_RULES } from "./compatibility";
export type {
  ResolvedCompatibilityOptions,
  ResolvedDeliverabilityOptions,
  ResolvedLinksOptions,
  ResolvedOptions,
  Rule,
  RuleHit,
  RuleMeta,
  RuleOverrides,
  WalkContext,
} from "./types";
export type { RuleId } from "./rule-ids";
export { isOpaqueHex } from "./contrast";
