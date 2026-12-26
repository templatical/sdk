import "./dom-stubs";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { nextTick, reactive, ref } from "vue";
import type { TemplateContent } from "@templatical/types";

function createContent(): TemplateContent {
  return {
    blocks: [{ id: "b1", type: "paragraph" }],
    settings: {},
  } as TemplateContent;
}

interface QualityMockHandle {
  lintTemplate: ReturnType<typeof vi.fn>;
  resolveImport: () => void;
  rejectImport: (err: unknown) => void;
}

/**
 * Stage a per-test mock for `@templatical/quality` whose dynamic import can
 * be deferred. The composable funnels every linter through the package's
 * single `lintTemplate` entry point, so that's the only spy we need.
 * Returns the spy + resolver so the test can control timing.
 */
async function setupQualityMock(): Promise<QualityMockHandle> {
  vi.resetModules();

  const lintTemplate = vi.fn(() => [] as unknown[]);
  let resolve!: () => void;
  let reject!: (err: unknown) => void;
  const importPromise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  vi.doMock("@templatical/quality", async () => {
    await importPromise;
    return { lintTemplate };
  });

  return {
    lintTemplate,
    resolveImport: resolve,
    rejectImport: reject,
  };
}

async function loadComposable() {
  return (await import("../src/composables/useTemplateLint")).useTemplateLint;
}

describe("useTemplateLint", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each(["development", "production"])(
    "logs one development hint through logger.info after two failed imports (%s)",
    async (mode) => {
      vi.stubEnv("NODE_ENV", mode);
      const mock = await setupQualityMock();
      const { logger } = await import("../src/utils/logger");
      const info = vi.spyOn(logger, "info");
      const consoleInfo = vi
        .spyOn(console, "info")
        .mockImplementation(() => {});
      const useTemplateLint = await loadComposable();
      const start = () =>
        useTemplateLint({
          content: ref(createContent()),
          options: {},
          updateBlock: vi.fn(),
          updateSettings: vi.fn(),
          deleteBlock: vi.fn(),
        });
      const first = start();
      mock.rejectImport(new Error("quality missing"));
      await vi.waitFor(() => expect(first.unavailable.value).toBe(true));
      const second = start();
      await vi.waitFor(() => expect(second.unavailable.value).toBe(true));
      expect(info).toHaveBeenCalledExactlyOnceWith(
        "@templatical/quality isn't installed, so the Issues panel and its lint badges are off. Add @templatical/quality to your dependencies to turn them on.",
      );
      expect(consoleInfo).toHaveBeenCalledTimes(mode === "production" ? 0 : 1);
      expect(first.ready.value).toBe(false);
      expect(second.ready.value).toBe(false);
      first.destroy();
      second.destroy();
    },
  );

  it("does not run linters after destroy() if dynamic import resolves later", async () => {
    const mock = await setupQualityMock();
    const useTemplateLint = await loadComposable();

    const content = ref(createContent());

    const result = useTemplateLint({
      content,
      options: {},
      updateBlock: vi.fn(),
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
      debounce: 10,
    });

    // Tear down the consumer immediately, BEFORE the dynamic import resolves.
    result.destroy();

    // Now resolve the import — load() will run its post-await body. The fix
    // must short-circuit so it neither calls lintTemplate nor installs a watcher.
    mock.resolveImport();
    // Let microtasks settle.
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();

    expect(mock.lintTemplate).not.toHaveBeenCalled();
    expect(result.ready.value).toBe(false);

    // Mutate content. If a leaked watcher exists, it would fire runLint after
    // its debounce window.
    content.value = {
      blocks: [{ id: "b2", type: "paragraph" }],
      settings: {},
    } as TemplateContent;
    await new Promise((r) => setTimeout(r, 50));

    expect(mock.lintTemplate).not.toHaveBeenCalled();
  });

  it("keeps ready false and sets unavailable when the package cannot be imported", async () => {
    // RightSidebar hides the Issues tab on `unavailable`, so a failed import
    // must set it, and must not report the linter as ready.
    const mock = await setupQualityMock();
    const useTemplateLint = await loadComposable();

    const result = useTemplateLint({
      content: ref(createContent()),
      options: {},
      updateBlock: vi.fn(),
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
    });
    expect(result.ready.value).toBe(false);
    expect(result.unavailable.value).toBe(false);

    mock.rejectImport(new Error("Cannot find module '@templatical/quality'"));
    await vi.waitFor(() => expect(result.unavailable.value).toBe(true));
    expect(result.ready.value).toBe(false);
    expect(mock.lintTemplate).not.toHaveBeenCalled();
  });

  it("treats an empty module as unavailable, the way a production build stubs an omitted peer", async () => {
    // Vite's production build resolves an omitted optional peer to an empty
    // module instead of rejecting, so the import succeeds with no exports.
    // `lintTemplate` is listed as undefined because Vitest throws on reading
    // an export the factory leaves out, which a real namespace never does.
    vi.resetModules();
    vi.doMock("@templatical/quality", () => ({
      default: {},
      lintTemplate: undefined,
    }));
    const { logger } = await import("../src/utils/logger");
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const useTemplateLint = await loadComposable();
    const options = reactive<Record<string, unknown>>({});

    const result = useTemplateLint({
      content: ref(createContent()),
      options,
      updateBlock: vi.fn(),
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
    });
    await vi.waitFor(() => expect(result.unavailable.value).toBe(true));

    // A later options change must not reach the missing linter.
    options.contentLocale = "de";
    await nextTick();

    expect(result.ready.value).toBe(false);
    expect(result.issues.value).toEqual([]);
    expect(consoleError).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(
      "@templatical/quality isn't installed, so the Issues panel and its lint badges are off. Add @templatical/quality to your dependencies to turn them on.",
    );
    result.destroy();
  });

  it("runs lintTemplate on content changes when alive", async () => {
    const mock = await setupQualityMock();
    const useTemplateLint = await loadComposable();

    const content = ref(createContent());

    useTemplateLint({
      content,
      options: {},
      updateBlock: vi.fn(),
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
      debounce: 10,
    });

    mock.resolveImport();
    // First lint runs synchronously after import resolves.
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();

    expect(mock.lintTemplate).toHaveBeenCalledTimes(1);

    content.value = {
      blocks: [{ id: "b2", type: "paragraph" }],
      settings: {},
    } as TemplateContent;
    await new Promise((r) => setTimeout(r, 50));

    expect(mock.lintTemplate).toHaveBeenCalledTimes(2);
  });

  it("surfaces the merged issues lintTemplate returns", async () => {
    const mock = await setupQualityMock();
    // lintTemplate merges the four categories inside the
    // quality package; the composable just surfaces whatever it returns.
    mock.lintTemplate.mockReturnValue([
      { ruleId: "a11y.x", blockId: "b1", severity: "error", message: "a" },
      { ruleId: "structure.x", blockId: "b1", severity: "error", message: "b" },
      { ruleId: "link.x", blockId: "b1", severity: "error", message: "c" },
      {
        ruleId: "deliverability.x",
        blockId: "b1",
        severity: "warning",
        message: "d",
      },
    ]);
    const useTemplateLint = await loadComposable();

    const result = useTemplateLint({
      content: ref(createContent()),
      options: {},
      updateBlock: vi.fn(),
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
      debounce: 10,
    });

    mock.resolveImport();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();

    expect(result.issues.value.map((i) => i.ruleId)).toEqual([
      "a11y.x",
      "structure.x",
      "link.x",
      "deliverability.x",
    ]);
  });

  it("does not start lint when options.disabled is true", async () => {
    const mock = await setupQualityMock();
    const useTemplateLint = await loadComposable();

    useTemplateLint({
      content: ref(createContent()),
      options: { disabled: true },
      updateBlock: vi.fn(),
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
    });

    // Even if we resolve the (un-awaited) import, nothing should run.
    mock.resolveImport();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();

    expect(mock.lintTemplate).not.toHaveBeenCalled();
  });

  it("starts lint when localization is the only enabled category", async () => {
    const mock = await setupQualityMock();
    const useTemplateLint = await loadComposable();

    useTemplateLint({
      content: ref(createContent()),
      options: {
        a11y: false,
        structure: false,
        link: false,
        deliverability: false,
        compat: false,
      },
      updateBlock: vi.fn(),
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
    });

    mock.resolveImport();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();

    expect(mock.lintTemplate).toHaveBeenCalledTimes(1);
  });

  it("starts lint when only the original three categories are false", async () => {
    const mock = await setupQualityMock();
    const useTemplateLint = await loadComposable();
    const options = {
      a11y: false,
      structure: false,
      link: false,
    } as const;

    const result = useTemplateLint({
      content: ref(createContent()),
      options,
      updateBlock: vi.fn(),
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
    });

    mock.resolveImport();
    await vi.waitFor(() => expect(result.ready.value).toBe(true));
    expect(mock.lintTemplate).toHaveBeenCalledTimes(1);
    expect(mock.lintTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ blocks: expect.any(Array) }),
      options,
    );
  });

  it("still starts lint when only some tools are disabled", async () => {
    const mock = await setupQualityMock();
    const useTemplateLint = await loadComposable();

    const options = { a11y: false, structure: false } as const;
    useTemplateLint({
      content: ref(createContent()),
      options,
      updateBlock: vi.fn(),
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
      debounce: 10,
    });

    mock.resolveImport();
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();

    // The composable still calls lintTemplate while at least one tool is
    // active; the per-tool false is enforced inside the linter functions
    // (each returns []). Options pass through unchanged.
    expect(mock.lintTemplate).toHaveBeenCalledTimes(1);
    expect(mock.lintTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ blocks: expect.any(Array) }),
      options,
    );
  });
});

describe("isLintFullyDisabled", () => {
  it("returns false for undefined options", async () => {
    const { isLintFullyDisabled } =
      await import("../src/composables/useTemplateLint");
    expect(isLintFullyDisabled(undefined)).toBe(false);
  });

  it("returns false for empty options", async () => {
    const { isLintFullyDisabled } =
      await import("../src/composables/useTemplateLint");
    expect(isLintFullyDisabled({})).toBe(false);
  });

  it("returns true when disabled flag is set", async () => {
    const { isLintFullyDisabled } =
      await import("../src/composables/useTemplateLint");
    expect(isLintFullyDisabled({ disabled: true })).toBe(true);
  });

  it("returns false when localization is still enabled", async () => {
    const { isLintFullyDisabled } =
      await import("../src/composables/useTemplateLint");
    expect(
      isLintFullyDisabled({
        a11y: false,
        structure: false,
        link: false,
        deliverability: false,
        compat: false,
      }),
    ).toBe(false);
  });

  it("returns false when only the original three tool keys are false", async () => {
    const { isLintFullyDisabled } =
      await import("../src/composables/useTemplateLint");
    expect(
      isLintFullyDisabled({
        a11y: false,
        structure: false,
        link: false,
      }),
    ).toBe(false);
  });

  it("returns false when only two tools are disabled", async () => {
    const { isLintFullyDisabled } =
      await import("../src/composables/useTemplateLint");
    expect(isLintFullyDisabled({ a11y: false, structure: false })).toBe(false);
  });
});

it("refuses removal through a legacy fix in a language view", async () => {
  const useTemplateLint = await loadComposable();
  const content = ref(createContent());
  content.value.settings.locale = "en";
  content.value.settings.locales = ["de"];
  const lint = useTemplateLint({
    content,
    options: { disabled: true, contentLocale: "de" },
    updateBlock: () => {},
    updateSettings: () => {},
    deleteBlock: (id) => {
      content.value.blocks = content.value.blocks.filter(
        (block) => block.id !== id,
      );
    },
  });
  lint.applyFix({
    blockId: "b1",
    ruleId: "structure.empty-section",
    severity: "warning",
    message: "Empty",
    suggestion: "Remove",
    reference: "",
    fix: {
      description: "Legacy removal without metadata",
      apply: (ctx) => ctx.deleteBlock("b1"),
    },
  });
  expect(content.value.blocks.map((block) => block.id)).toEqual(["b1"]);
  lint.destroy();
});

it("removes a block through a fix in the default language", async () => {
  const useTemplateLint = await loadComposable();
  const content = ref(createContent());
  content.value.settings.locale = "en";
  const lint = useTemplateLint({
    content,
    options: { disabled: true },
    updateBlock: () => {},
    updateSettings: () => {},
    deleteBlock: (id) => {
      content.value.blocks = content.value.blocks.filter(
        (block) => block.id !== id,
      );
    },
  });
  lint.applyFix({
    blockId: "b1",
    ruleId: "structure.empty-section",
    severity: "warning",
    message: "Empty",
    suggestion: "Remove",
    reference: "",
    fix: { description: "Remove", apply: (ctx) => ctx.deleteBlock("b1") },
  });
  expect(content.value.blocks.map((block) => block.id)).toEqual([]);
  lint.destroy();
});

describe("applying a fix after the content changed", () => {
  function fixIssue(content: TemplateContent) {
    // Like a real fix: it writes back a field as it was when linted.
    const snapshot = JSON.stringify(content.blocks);
    return {
      blockId: "b1",
      ruleId: "a11y.link-target-blank-no-rel",
      severity: "warning" as const,
      message: "m",
      suggestion: "s",
      reference: "",
      fix: {
        description: "fix",
        apply: (ctx: { updateBlock: (id: string, patch: object) => void }) =>
          ctx.updateBlock("b1", { snapshot }),
      },
    };
  }

  async function open(stillFlagged: () => boolean) {
    const mock = await setupQualityMock();
    mock.lintTemplate.mockImplementation((content: TemplateContent) =>
      stillFlagged() ? [fixIssue(content)] : [],
    );
    const useTemplateLint = await loadComposable();
    const content = ref(createContent());
    const updateBlock = vi.fn();
    const lint = useTemplateLint({
      content,
      options: {},
      updateBlock,
      updateSettings: vi.fn(),
      deleteBlock: vi.fn(),
      debounce: 10_000,
    });
    mock.resolveImport();
    await vi.waitFor(() => expect(lint.ready.value).toBe(true));
    return { mock, content, updateBlock, lint };
  }

  it("relints and applies the fix to the current content, not the linted one", async () => {
    const { mock, content, updateBlock, lint } = await open(() => true);
    const stale = lint.issues.value[0];
    content.value.blocks[0] = {
      id: "b1",
      type: "paragraph",
      content: "edited",
    } as never;
    await nextTick();

    lint.applyFix(stale);

    expect(mock.lintTemplate).toHaveBeenCalledTimes(2);
    expect(updateBlock).toHaveBeenCalledExactlyOnceWith("b1", {
      snapshot: JSON.stringify(content.value.blocks),
    });
    lint.destroy();
  });

  it("applies nothing when the issue is gone after the edit", async () => {
    let flagged = true;
    const { content, updateBlock, lint } = await open(() => flagged);
    const stale = lint.issues.value[0];
    flagged = false;
    content.value.blocks[0] = {
      id: "b1",
      type: "paragraph",
      content: "x",
    } as never;
    await nextTick();

    lint.applyFix(stale);

    expect(updateBlock).not.toHaveBeenCalled();
    expect(lint.issues.value).toEqual([]);
    lint.destroy();
  });

  it("relints for an edit made in the same task as the fix", async () => {
    const { mock, content, updateBlock, lint } = await open(() => true);
    const stale = lint.issues.value[0];
    content.value.blocks[0] = {
      id: "b1",
      type: "paragraph",
      content: "now",
    } as never;

    lint.applyFix(stale);

    expect(mock.lintTemplate).toHaveBeenCalledTimes(2);
    expect(updateBlock).toHaveBeenCalledExactlyOnceWith("b1", {
      snapshot: JSON.stringify(content.value.blocks),
    });
    lint.destroy();
  });
});
