import type { TemplateContent } from "@templatical/types";
import type {
  A11yLintOptions,
  CompatLintOptions,
  DeliverabilityLintOptions,
  LinkLintOptions,
  LintIssue,
  ResolvedOptions,
  Rule,
  RuleHit,
  RuleOverrides,
  Severity,
  StructureLintOptions,
} from "./types";
import {
  DEFAULT_A11Y_THRESHOLDS,
  DEFAULT_COMPATIBILITY_THRESHOLDS,
  DEFAULT_DELIVERABILITY_THRESHOLDS,
  DEFAULT_NON_PRODUCTION_HOSTS,
} from "./types";
import { DEFAULT_SHORTENER_HOSTS } from "./deliverability/shorteners";
import { helpUrl } from "./help-url";
import { knownRuleOverrides } from "./rule-ids";
import { walkBlocks } from "./walk";

export type MessageFormatter = (
  locale: string,
  /** The rule's id, or `<id>.<variant>` for a hit with a message variant. */
  messageId: string,
  params?: Record<string, string | number>,
) => { message: string; suggestion: string };

/**
 * Walk the tree once, dispatch every block-level rule, then run every
 * template-level rule. Each tool (lintAccessibility, lintStructure, …)
 * wraps this with its own rule list + message formatter and a pre-built
 * `ResolvedOptions` containing that tool's overrides and tool-scoped config.
 */
export function runRules(
  content: TemplateContent,
  rules: Rule[],
  opts: ResolvedOptions,
  formatMessage: MessageFormatter,
): LintIssue[] {
  const issues: LintIssue[] = [];

  function buildIssue(
    ruleId: string,
    severity: Exclude<Severity, "off">,
    hit: RuleHit,
  ): LintIssue {
    const messageId = hit.messageVariant
      ? `${ruleId}.${hit.messageVariant}`
      : ruleId;
    const formatted = formatMessage(opts.locale, messageId, hit.params);
    return {
      blockId: hit.blockId,
      ruleId,
      category: ruleId.split(".")[0] as LintIssue["category"],
      severity,
      ...formatted,
      reference: helpUrl(ruleId, opts.locale),
      ...(hit.clients ? { clients: hit.clients } : {}),
      ...(hit.excerpt ? { excerpt: hit.excerpt } : {}),
      fix: hit.fix,
    };
  }

  walkBlocks(content, (block, ctx) => {
    for (const rule of rules) {
      const sev = opts.severity(rule.meta.id);
      if (sev === "off" || !rule.block) continue;
      const hit = rule.block(block, ctx, opts);
      if (hit !== null) {
        issues.push(buildIssue(rule.meta.id, sev, hit));
      }
    }
  });

  for (const rule of rules) {
    const sev = opts.severity(rule.meta.id);
    if (sev === "off" || !rule.template) continue;
    const hits = rule.template(content, opts);
    for (const hit of hits) {
      issues.push(buildIssue(rule.meta.id, sev, hit));
    }
  }

  return issues;
}

/**
 * Build a `ResolvedOptions` for a given tool. Each tool wrapper passes its
 * own per-tool bag; fields not relevant to the tool fall back to defaults
 * (e.g. `lintStructure` still gets `thresholds` populated, but no structure
 * rule reads them).
 */
export function resolveOptions(args: {
  locale: string | undefined;
  rules: Rule[];
  overrides: RuleOverrides | undefined;
  thresholds: Partial<import("./types").LintThresholds> | undefined;
  nonProductionHosts: string[] | undefined;
  deliverabilityThresholds?: Partial<
    import("./types").DeliverabilityThresholds
  >;
  shortenerHosts?: string[];
  compatibilityThresholds?: Partial<import("./types").CompatibilityThresholds>;
}): ResolvedOptions {
  const overrides = knownRuleOverrides(args.overrides);
  const thresholds = {
    ...DEFAULT_A11Y_THRESHOLDS,
    ...(args.thresholds ?? {}),
  };
  const links = {
    nonProductionHosts: args.nonProductionHosts ?? DEFAULT_NON_PRODUCTION_HOSTS,
  };
  const deliverability = {
    minTextLength:
      args.deliverabilityThresholds?.minTextLength ??
      DEFAULT_DELIVERABILITY_THRESHOLDS.minTextLength,
    shortenerHosts: args.shortenerHosts ?? DEFAULT_SHORTENER_HOSTS,
  };
  const compatibility = {
    maxHtmlBytes:
      args.compatibilityThresholds?.maxHtmlBytes ??
      DEFAULT_COMPATIBILITY_THRESHOLDS.maxHtmlBytes,
  };
  const locale = args.locale ?? "en";
  const rules = args.rules;

  return {
    locale,
    rules: overrides,
    thresholds,
    links,
    deliverability,
    compatibility,
    severity: (ruleId: string): Severity => {
      const override = overrides[ruleId];
      if (override !== undefined) {
        return override;
      }
      const rule = rules.find((r) => r.meta.id === ruleId);
      return rule?.meta.severity ?? "warning";
    },
  };
}

/** Resolver for the deliverability linter — reads `options.deliverability`. */
export function resolveDeliverabilityOptions(
  locale: string | undefined,
  tool: DeliverabilityLintOptions,
  rules: Rule[],
  overrides?: RuleOverrides,
): ResolvedOptions {
  return resolveOptions({
    locale,
    rules,
    overrides,
    thresholds: undefined,
    nonProductionHosts: undefined,
    deliverabilityThresholds: tool.thresholds,
    shortenerHosts: tool.shortenerHosts,
  });
}

/** Resolver for pass-through compatibility checks. */
export function resolveCompatibilityOptions(
  locale: string | undefined,
  tool: CompatLintOptions,
  rules: Rule[],
  overrides?: RuleOverrides,
): ResolvedOptions {
  return resolveOptions({
    locale,
    rules,
    overrides,
    thresholds: undefined,
    nonProductionHosts: undefined,
    compatibilityThresholds: tool.thresholds,
  });
}

/**
 * Resolver for the accessibility linter — reads `options.a11y`.
 */
export function resolveAccessibilityOptions(
  locale: string | undefined,
  tool: A11yLintOptions,
  rules: Rule[],
  overrides?: RuleOverrides,
): ResolvedOptions {
  return resolveOptions({
    locale,
    rules,
    overrides,
    thresholds: tool.thresholds,
    nonProductionHosts: undefined,
  });
}

/**
 * Resolver for the structure linter — reads `options.structure`.
 */
export function resolveStructureOptions(
  locale: string | undefined,
  tool: StructureLintOptions,
  rules: Rule[],
  overrides?: RuleOverrides,
): ResolvedOptions {
  return resolveOptions({
    locale,
    rules,
    overrides,
    thresholds: undefined,
    nonProductionHosts: undefined,
  });
}

/**
 * Resolver for the links linter — reads `options.link`.
 */
export function resolveLinksOptions(
  locale: string | undefined,
  tool: LinkLintOptions,
  rules: Rule[],
  overrides?: RuleOverrides,
): ResolvedOptions {
  return resolveOptions({
    locale,
    rules,
    overrides,
    thresholds: undefined,
    nonProductionHosts: tool.nonProductionHosts,
  });
}
