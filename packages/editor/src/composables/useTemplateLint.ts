import { ref, shallowRef, watch, type Ref } from "vue";
import { watchDebounced } from "@vueuse/core";
import { logger } from "../utils/logger";
import type {
  Block,
  CustomBlockDefinition,
  SyntaxPreset,
  SyntaxPresetName,
  TemplateContent,
  TemplateSettings,
} from "@templatical/types";
import {
  defaultLocaleOf,
  isSection,
  isWrapper,
  resolveLocale,
} from "@templatical/types";
// Type-only import — runtime is dynamically loaded.
import type {
  LintIssue,
  LintOptions,
  lintTemplate as LintTemplateFn,
} from "@templatical/quality";

export type { LintIssue, LintOptions } from "@templatical/quality";

/**
 * Mirrors `isLintFullyDisabled` from `@templatical/quality`. Duplicated
 * here to avoid a static runtime import of the optional peer, which would
 * defeat the editor's lazy-load gate. All category keys must be false;
 * keep this check in sync with the quality package.
 */
export function isLintFullyDisabled(
  options: false | LintOptions | undefined,
): boolean {
  if (options === false) return true;
  if (!options) return false;
  if (options.disabled === true) return true;
  return (
    options.a11y === false &&
    options.structure === false &&
    options.link === false &&
    options.deliverability === false &&
    options.compat === false &&
    options.localization === false
  );
}

export interface UseTemplateLintOptions {
  content: Ref<TemplateContent>;
  options: LintOptions;
  customBlocks?: CustomBlockDefinition[];
  mergeTagSyntax?: SyntaxPresetName | SyntaxPreset;
  updateBlock: (blockId: string, updates: Partial<Block>) => void;
  updateSettings: (updates: Partial<TemplateSettings>) => void;
  deleteBlock: (blockId: string) => void;
  /** Debounce in ms; defaults to 500 to match the plan. */
  debounce?: number;
}

export interface UseTemplateLintReturn {
  issues: Ref<LintIssue[]>;
  contentVersion: Readonly<Ref<number>>;
  lintVersion: Readonly<Ref<number>>;
  /** True once the quality package has been successfully imported. */
  ready: Ref<boolean>;
  /** True if the dynamic import failed (e.g. package not installed). */
  unavailable: Ref<boolean>;
  applyFix: (issue: LintIssue) => void;
  destroy: () => void;
}

interface Loaded {
  lintTemplate: typeof LintTemplateFn;
}

let warnedUnavailable = false;

/**
 * Live template linting. Runs every linter in `@templatical/quality`
 * (accessibility + structure + links + deliverability + compatibility + localization) on every content change,
 * debounced 500ms. Lazy-imports the quality package on first call so the
 * OSS bundle pays nothing for the chunk until linting actually starts.
 *
 * When all linting is turned off — `init({ lint: false })` or
 * every category key (`a11y`, `structure`, `link`,
 * `deliverability`, `compat`, `localization`) is set to
 * `false` — the dynamic import is skipped entirely and `issues` stays
 * empty. Saves the chunk download for consumers that turn the linter off.
 */
export function useTemplateLint(
  opts: UseTemplateLintOptions,
): UseTemplateLintReturn {
  const issues = ref<LintIssue[]>([]) as Ref<LintIssue[]>;
  const contentVersion = ref(0);
  const lintVersion = ref(-1);
  // One walk of the content per tick, before the render that reads the
  // versions; per write, the walk would repeat for every language's layers.
  const stopVersionWatch = watch(
    opts.content,
    () => {
      contentVersion.value++;
    },
    { deep: true },
  );
  const ready = ref(false);
  const unavailable = ref(false);
  const loaded = shallowRef<Loaded | null>(null);

  const disabled = isLintFullyDisabled(opts.options);

  let stopWatch: (() => void) | null = null;
  let destroyed = false;

  if (!disabled) {
    void load();
  }

  async function load(): Promise<void> {
    try {
      const mod = await import("@templatical/quality");
      // Bail if the consumer destroyed us during the dynamic import — both
      // to avoid mutating dead refs and to avoid leaking a watcher that
      // destroy() can no longer reach.
      if (destroyed) return;
      // A consumer's Vite production build resolves the omitted optional peer
      // to an empty module rather than failing the import.
      if (typeof mod.lintTemplate !== "function") {
        throw new TypeError("@templatical/quality has no lintTemplate export");
      }
      loaded.value = {
        lintTemplate: mod.lintTemplate,
      };
      ready.value = true;
      runLint();
      stopWatch = watchDebounced(contentVersion, runLint, {
        debounce: opts.debounce ?? 500,
      });
    } catch {
      if (destroyed) return;
      // The quality package is optional; surface the unavailable
      // flag so consumers can hide UI rather than crash.
      unavailable.value = true;
      if (!warnedUnavailable) {
        warnedUnavailable = true;
        logger.info(
          "@templatical/quality isn't installed, so the Issues panel and its lint badges are off. Add @templatical/quality to your dependencies to turn them on.",
        );
      }
    }
  }

  function runLint(): void {
    if (!loaded.value) return;
    const result = loaded.value.lintTemplate(opts.content.value, {
      ...opts.options,
      ...(opts.customBlocks !== undefined
        ? { customBlocks: opts.customBlocks }
        : {}),
      ...(opts.mergeTagSyntax !== undefined
        ? { mergeTagSyntax: opts.mergeTagSyntax }
        : {}),
    });
    lintVersion.value = contentVersion.value;
    issues.value = result;
  }

  // Re-run when severity overrides change at runtime.
  const stopOptionsWatch = watch(
    () => opts.options,
    () => {
      if (loaded.value) runLint();
    },
    { deep: true },
  );

  function applyFix(issue: LintIssue): void {
    if (!issue.fix) return;
    // Relint the current content and apply the same rule's fix on the same block, if it
    // still applies. Always: an edit made in the same task as this call has
    // not reached the version counters yet.
    if (loaded.value) {
      runLint();
      const fresh = issues.value.find(
        (candidate) =>
          candidate.ruleId === issue.ruleId &&
          candidate.blockId === issue.blockId &&
          candidate.fix?.fieldPath === issue.fix?.fieldPath &&
          candidate.fix,
      );
      if (!fresh) return;
      issue = fresh;
    }
    issue.fix!.apply({
      // The block as the linted language shows it, so a whole-field fix
      // carries that language's text rather than the default language's.
      getBlock: (blockId) => {
        const content = opts.content.value;
        const view = resolveLocale(
          content,
          opts.options.contentLocale ?? defaultLocaleOf(content),
        );
        const pending = [...view.blocks];
        while (pending.length > 0) {
          const block = pending.pop()!;
          if (block.id === blockId) return block;
          if (isSection(block)) pending.push(...block.children.flat());
          else if (isWrapper(block)) pending.push(...block.children);
        }
        return undefined;
      },
      updateBlock: opts.updateBlock,
      updateSettings: opts.updateSettings,
      deleteBlock: (blockId) => {
        const defaultLocale = opts.content.value.settings.locale ?? "en";
        if ((opts.options.contentLocale ?? defaultLocale) === defaultLocale)
          opts.deleteBlock(blockId);
      },
    });
    // The content watcher will re-lint via the debounced watcher.
  }

  function destroy(): void {
    destroyed = true;
    stopWatch?.();
    stopVersionWatch();
    stopOptionsWatch();
  }

  return {
    issues,
    contentVersion,
    lintVersion,
    ready,
    unavailable,
    applyFix,
    destroy,
  };
}
