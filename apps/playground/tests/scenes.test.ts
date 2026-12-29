import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { lintTemplate } from "@templatical/quality";
import {
  createDefaultTemplateContent,
  localeCoverage,
  resolveLocale,
} from "@templatical/types";
import {
  AI_RECORDINGS,
  createMockAiProvider,
  createMockTranslationProvider,
  createStandInEditor,
} from "@templatical/ai-kit/testing";
import { storageCanvas } from "../src/scenes/storage/canvas";
import {
  SCENES,
  SCENE_GROUP_ORDER,
  getScene,
  parsePlaygroundRoute,
  sceneNeighbours,
  scenesByGroup,
} from "../src/scenes/index";
import de from "../src/i18n/de";
import en from "../src/i18n/en";
import {
  RAIL_NAV_GROUPS,
  codeSpans,
  localeLabel,
  plainText,
  sceneTitle,
} from "../src/host/catalogNav";
import { NOTE_IDS } from "../src/host/sceneNotes";
import { SCENE_ICONS } from "../src/host/catalogIcons";
import { sceneHref } from "../src/host/sceneHref";
import { configKeys, snippetContainsKeys } from "../src/host/snippet-keys";
import {
  registerDataSourcePicker,
  resolveDataSourcePicker,
} from "../src/templates";

const DOCS_ROOT = join(import.meta.dirname, "../../docs");

function docsFileFor(docs: string): string {
  const path = (docs.split("#")[0] ?? docs).replace(/^\//, "");
  if (path === "" || path.endsWith("/")) {
    return join(DOCS_ROOT, path, "index.md");
  }
  return join(DOCS_ROOT, `${path}.md`);
}

describe("parsePlaygroundRoute", () => {
  it("treats / as the catalog", () => {
    expect(parsePlaygroundRoute("/")).toEqual({ kind: "catalog" });
  });

  it("parses /scenes/:id and query", () => {
    const r = parsePlaygroundRoute(
      "/scenes/minimum",
      "?shadowDom=1&readonly=1",
    );
    expect(r).toEqual({
      kind: "scene",
      id: "minimum",
      search: expect.any(URLSearchParams),
    });
    if (r.kind !== "scene") throw new Error("expected scene");
    expect(r.search.get("shadowDom")).toBe("1");
    expect(r.search.get("readonly")).toBe("1");
  });

  it("does not treat /scenes/minimum.md as a scene route", () => {
    expect(parsePlaygroundRoute("/scenes/minimum.md").kind).toBe("unknown");
  });

  it("treats an unknown id as a scene route", () => {
    const r = parsePlaygroundRoute("/scenes/nope");
    expect(r).toEqual({
      kind: "scene",
      id: "nope",
      search: expect.any(URLSearchParams),
    });
  });
});

const CONFIGURE_IDS = [
  "fonts",
  "defaults",
  "theming",
  "header-actions",
  "layout",
  "i18n",
  "languages",
  "shadow-dom-off",
  "issues",
  "custom-blocks",
  "custom-blocks-data-source",
  "countdown",
  "media-on-request",
] as const;

const PERSONALIZATION_IDS = [
  "merge-tags",
  "merge-tags-on-request",
  "merge-tags-samples",
  "merge-tags-resolve-preview",
  "logic-tags",
  "display-conditions",
] as const;

const BACKEND_IDS = [
  "templates",
  "version-history",
  "comments",
  "collaboration",
  "ai",
  "saved-blocks",
  "media",
  "test-email",
  "render",
] as const;

const AUTHOR_IDS = [...PERSONALIZATION_IDS, ...CONFIGURE_IDS] as const;

const AUTHOR_DOCS: Record<(typeof AUTHOR_IDS)[number], string> = {
  "merge-tags": "/guide/merge-tags#configuration",
  "merge-tags-on-request": "/guide/merge-tags#dynamic-tag-loading",
  "merge-tags-samples": "/guide/preview-rendering#sample-values",
  "merge-tags-resolve-preview":
    "/guide/preview-rendering#resolved-data-with-resolvepreview",
  "logic-tags": "/guide/logic-tags",
  "display-conditions": "/guide/display-conditions",
  "custom-blocks": "/guide/custom-blocks",
  "custom-blocks-data-source": "/guide/custom-blocks#data-sources",
  countdown: "/guide/countdown",
  "media-on-request": "/guide/images#browse-and-pick",
  issues: "/quality/#wire-into-the-editor",
  fonts: "/guide/fonts#restricting-the-built-in-fonts",
  defaults: "/guide/defaults#block-defaults",
  theming: "/guide/theming#themeoverrides-config",
  "header-actions": "/api/editor#header-actions",
  layout: "/guide/layout",
  i18n: "/guide/i18n#setting-the-locale",
  languages: "/guide/localized-templates",
  "shadow-dom-off": "/guide/shadow-dom#opt-out-shadowdom-false",
};

const IMPORT_IDS = [
  "import-unlayer",
  "import-beefree",
  "import-stripo",
  "import-topol",
  "import-chamaileon",
  "import-easy-email-pro",
  "import-mjml",
  "import-html",
] as const;

const IMPORT_DOCS: Record<(typeof IMPORT_IDS)[number], string> = {
  "import-unlayer": "/guide/migration-from-unlayer#usage",
  "import-beefree": "/guide/migration-from-beefree#usage",
  "import-html": "/guide/migration-from-html#usage",
  "import-mjml": "/guide/migration-from-mjml#usage",
  "import-topol": "/guide/migration-from-topol#usage",
  "import-stripo": "/guide/migration-from-stripo#usage",
  "import-chamaileon": "/guide/migration-from-chamaileon#usage",
  "import-easy-email-pro": "/guide/migration-from-easy-email-pro#usage",
};

const IMPORT_CONVERT_FN: Record<(typeof IMPORT_IDS)[number], string> = {
  "import-unlayer": "convertUnlayerTemplate",
  "import-beefree": "convertBeeFreeTemplate",
  "import-html": "convertHtmlTemplate",
  "import-mjml": "convertMjmlTemplate",
  "import-topol": "convertTopolTemplate",
  "import-stripo": "convertStripoTemplate",
  "import-chamaileon": "convertChamaileonTemplate",
  "import-easy-email-pro": "convertEasyEmailProTemplate",
};

describe("registry", () => {
  it("registers minimum, then configure, personalization, backend, import, examples", () => {
    expect(SCENES).toHaveLength(45);
    expect(SCENES.map((s) => s.id)).toEqual([
      "minimum",
      ...CONFIGURE_IDS,
      ...PERSONALIZATION_IDS,
      ...BACKEND_IDS,
      ...IMPORT_IDS,
      "example-launchpad-launch",
      "example-launchpad-reset",
      "example-flowwork-welcome",
      "example-flowwork-newsletter",
      "example-sable-order",
      "example-sable-friday",
      "example-northstage-event",
      "example-northstage-ar",
    ]);
    expect(getScene("minimum")?.group).toBe("minimum");
    expect(getScene("minimum")?.docs).toBe(
      "/getting-started/quick-start#mount-the-editor",
    );
    expect(getScene("saved-blocks")?.docs).toBe("/backend/saved-blocks");
    expect(getScene("templates")?.docs).toBe("/backend/templates");
    expect(getScene("version-history")?.docs).toBe("/backend/version-history");
    expect(getScene("comments")?.docs).toBe("/backend/comments");
    expect(getScene("collaboration")?.docs).toBe("/backend/collaboration");
    expect(getScene("ai")?.docs).toBe("/backend/ai");
    expect(getScene("media")?.docs).toBe("/backend/media");
    expect(getScene("test-email")?.docs).toBe("/backend/test-email");
    expect(getScene("render")?.docs).toBe("/backend/render");
    for (const id of CONFIGURE_IDS) {
      expect(getScene(id)?.group).toBe("configure");
    }
    for (const id of PERSONALIZATION_IDS) {
      expect(getScene(id)?.group).toBe("personalization");
    }
    for (const id of BACKEND_IDS) {
      expect(getScene(id)?.group).toBe("backend");
    }
    for (const id of AUTHOR_IDS) {
      expect(getScene(id)?.docs).toBe(AUTHOR_DOCS[id]);
    }
    for (const id of IMPORT_IDS) {
      expect(getScene(id)?.group).toBe("import");
      expect(getScene(id)?.docs).toBe(IMPORT_DOCS[id]);
    }
    expect(SCENES.map((s) => s.id)).not.toContain("content-direction");
    expect(SCENES.map((s) => s.id)).not.toContain("colors");
    expect(SCENES.map((s) => s.id)).not.toContain("html-block-preview");
    expect(getScene("example-launchpad-launch")?.group).toBe("examples");
    expect(getScene("example-launchpad-launch")?.docs).toBe(
      "/guide/examples#launchpad-launch",
    );
    expect(getScene("example-launchpad-reset")?.docs).toBe(
      "/guide/examples#launchpad-reset",
    );
    expect(getScene("example-flowwork-welcome")?.docs).toBe(
      "/guide/examples#flowwork-welcome",
    );
    expect(getScene("example-flowwork-newsletter")?.docs).toBe(
      "/guide/examples#flowwork-newsletter",
    );
    expect(getScene("example-sable-order")?.docs).toBe(
      "/guide/examples#sable-order",
    );
    expect(getScene("example-sable-friday")?.docs).toBe(
      "/guide/examples#sable-friday",
    );
    expect(getScene("example-northstage-event")?.docs).toBe(
      "/guide/examples#northstage-event",
    );
    expect(getScene("example-northstage-ar")?.docs).toBe(
      "/guide/examples#northstage-ar",
    );
    expect(getScene("example-northstage-event")?.group).toBe("examples");
    expect(getScene("nope")).toBeUndefined();
  });

  it("groups minimum, configure, personalization, backend, import, examples", () => {
    const groups = [...scenesByGroup().keys()];
    expect(groups).toEqual([
      "minimum",
      "configure",
      "personalization",
      "backend",
      "import",
      "examples",
    ]);
  });

  it('i18n snippet contains uiLocale: "de"', () => {
    expect(getScene("i18n")?.snippet).toContain('uiLocale: "de"');
  });

  it("shadow-dom-off snippet contains shadowDom: false", () => {
    expect(getScene("shadow-dom-off")?.snippet).toMatch(/shadowDom:\s*false/);
  });

  it("does not advertise i18n English as a catalog variant", () => {
    expect(getScene("i18n")?.variants).toBeUndefined();
  });

  it("orders catalog groups with minimum first and examples last", () => {
    expect(SCENE_GROUP_ORDER[0]).toBe("minimum");
    expect(SCENE_GROUP_ORDER.at(-1)).toBe("examples");
  });

  it.each(SCENES.map((s) => [s.id, s.docs] as const))(
    "%s docs path exists as a file under apps/docs",
    (_id, docs) => {
      expect(existsSync(docsFileFor(docs)), docs).toBe(true);
    },
  );
});

describe("Languages scene", () => {
  const context = (query = "") => ({ search: new URLSearchParams(query) });

  it("offers German, French and Arabic language versions with template storage", () => {
    const scene = getScene("languages");
    expect(scene).toMatchObject({
      title: "Languages",
      job: "Language versions of one template",
      initKey: "localization",
      group: "configure",
      docs: "/guide/localized-templates",
    });
    expect(scene!.config(context())).toMatchObject({
      templates: { load: expect.any(Function), save: expect.any(Function) },
      localization: { locales: ["en", "de", "fr", "ar"] },
    });
    for (const copies of [en.scenes, de.scenes]) {
      expect((copies as SceneCopies).languages).toMatchObject({
        title: expect.stringMatching(/\S/),
        seeIt: expect.stringMatching(/\S/),
        note: expect.stringMatching(/\S/),
      });
    }
  });

  it("projects German text, a hero override and a hidden block, with Arabic direction", () => {
    const scene = getScene("languages");
    expect(scene?.content).toBeTypeOf("function");
    const content = scene!.content!(context());
    expect(content.settings).toMatchObject({
      locale: "en",
      locales: ["de", "ar"],
      l10n: { ar: { set: { direction: "rtl" } } },
    });
    const german = resolveLocale(content, "de");
    expect(german.blocks.find((b) => b.id === "languages-title")).toMatchObject(
      {
        content: "<p>Willkommen zur Herbstkollektion</p>",
      },
    );
    expect(german.blocks.find((b) => b.id === "languages-hero")).toMatchObject({
      src: "/examples/sable/buds.png",
    });
    expect(german.blocks.some((b) => b.id === "languages-us-only")).toBe(false);
    expect(resolveLocale(content, "ar").settings.direction).toBe("rtl");
    expect(localeCoverage(content, "de")).toEqual({
      translated: ["languages-title/content", "languages-copy/content"],
      missing: ["languages-hero/alt"],
      stale: ["languages-stale/content"],
    });
    expect(
      lintTemplate(content, { contentLocale: "de" })
        .filter((issue) => issue.ruleId === "localization.stale")
        .map((issue) => issue.blockId),
    ).toEqual(["languages-stale"]);
  });

  it("opens its own shared template for the collaboration variant", async () => {
    const scene = getScene("languages");
    expect(scene?.variants ?? []).toContainEqual({
      name: "As Ada, with collaboration",
      query: { collaboration: "1", user: "Ada" },
    });
    expect(scene!.config(context("collaboration=1&user=Ada"))).toMatchObject({
      user: { id: "user-ada", name: "Ada" },
      localization: { locales: ["en", "de", "fr", "ar"] },
      collaboration: {
        join: expect.any(Function),
        locks: { acquire: expect.any(Function) },
      },
    });
    const editor = { load: vi.fn(), create: vi.fn() };
    await scene!.open!(editor as never, context("collaboration=1&user=Ada"));
    expect(editor.load).toHaveBeenCalledExactlyOnceWith("playground-languages");
    await scene!.open!(editor as never, context());
    expect(editor.create).toHaveBeenCalledExactlyOnceWith({
      name: "Languages",
    });
  });

  // The shared backend keeps the first seed it gets for a template id.
  it("opens the collaboration scene's requests variant as a template of its own", async () => {
    const scene = getScene("collaboration")!;
    const editor = { load: vi.fn() };
    await scene.open!(editor as never, context());
    await scene.open!(editor as never, context("requests=1"));
    expect(editor.load.mock.calls).toEqual([
      ["playground-collaboration"],
      ["playground-collaboration-requests"],
    ]);
  });

  it("builds 300 blocks of mixed types in 20 languages for the scale variant, half translated and a tenth out of date", async () => {
    const scene = getScene("languages")!;
    expect(scene.variants).toContainEqual({
      name: "300 blocks in 20 languages",
      query: { scale: "1" },
    });
    const content = scene.content!(context("scale=1"));
    const blocks = content.blocks.flatMap((block) =>
      block.type === "section" ? [block, ...block.children.flat()] : [block],
    );
    expect(blocks).toHaveLength(300);
    expect(new Set(blocks.map((block) => block.type))).toEqual(
      new Set([
        "title",
        "paragraph",
        "image",
        "button",
        "menu",
        "section",
        "video",
        "table",
        "divider",
        "html",
        "spacer",
      ]),
    );
    expect([content.settings.locale, ...content.settings.locales!]).toEqual([
      "en",
      "de",
      "fr",
      "es",
      "ja",
      "nl",
      "ca",
      "pt-BR",
      "ar",
      "it",
      "pl",
      "sv",
      "da",
      "fi",
      "nb",
      "cs",
      "hu",
      "tr",
      "ko",
      "zh-CN",
    ]);
    const config = scene.config(context("scale=1"));
    expect(config.localization?.locales).toEqual(content.settings.locales);
    for (const locale of content.settings.locales!) {
      const coverage = localeCoverage(content, locale);
      expect([
        coverage.translated.length,
        coverage.stale.length,
        coverage.missing.length,
      ]).toEqual([112, 28, 140]);
    }

    vi.stubGlobal("window", {});
    try {
      await config.translation!.translate(
        {
          templateId: null,
          sourceLocale: "en",
          targetLocale: "de",
          fields: [
            { id: "scale-0/content", text: "<p>Line 0</p>", format: "html" },
            { id: "scale-2/alt", text: "Line 2", format: "text" },
          ],
        },
        new AbortController().signal,
      );
      expect(
        (window as { __tplPlaygroundTranslateCalls?: unknown })
          .__tplPlaygroundTranslateCalls,
      ).toEqual([{ fields: 2, chars: 19 }]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("runs the displayed snippet with a complete in-memory templates provider", async () => {
    const scene = getScene("languages");
    expect(scene?.snippet).toBeTypeOf("string");
    const run = new Function(
      "init",
      "createDefaultTemplateContent",
      "AI_RECORDINGS",
      "createMockAiProvider",
      "createMockTranslationProvider",
      "document",
      `return (async () => {
      ${scene!.snippet.replace(/^import .*;\n/gm, "")}
      return editor;
    })();`,
    );
    const config = await run(
      async (config: unknown) => ({
        ...(config as object),
        load: async () => {},
      }),
      createDefaultTemplateContent,
      AI_RECORDINGS,
      createMockAiProvider,
      createMockTranslationProvider,
      { getElementById: () => ({}) },
    );
    expect(config.localization).toEqual({
      locales: ["en", "de", "fr", "ar"],
      doNotTranslate: ["Sable"],
    });
    expect(config.translation.translate).toBeTypeOf("function");
    expect(config.ai.rewrite).toBeTypeOf("function");
    const template = await config.templates.load("languages");
    expect(template).toMatchObject({
      id: "languages",
      content: { settings: { locale: "en" }, blocks: [] },
    });
    const patch = {
      content: {
        ...template.content,
        settings: { ...template.content.settings, locales: ["de"] },
      },
    };
    expect(await config.templates.save("languages", patch)).toMatchObject(
      patch,
    );
    expect(await config.templates.load("languages")).toMatchObject(patch);
  });
});

describe("Custom blocks from your data scene", () => {
  const context = { search: new URLSearchParams() };

  it("opens with an unfetched article and points at its fetch control", () => {
    const scene = getScene("custom-blocks-data-source")!;
    expect(scene).toMatchObject({
      group: "configure",
      initKey: "customBlocks[].dataSource",
      docs: "/guide/custom-blocks#data-sources",
      pointer: {
        selector: '[data-block-type="custom"] button:not([aria-label])',
        root: "editor",
      },
    });
    expect(scene.content!(context).blocks).toMatchObject([
      { type: "custom", customType: "featured-article", dataSourceFetched: false },
    ]);
    expect(scene.snippet).toMatch(/dataSource:\s*\{[\s\S]*onFetch:\s*async/);
  });

  it("fetches article field values through the playground picker", async () => {
    const definition = getScene("custom-blocks-data-source")!.config(context)
      .customBlocks?.[0];
    expect(definition?.dataSource?.label).toBe("Change article");
    let pickerTitle = "";
    registerDataSourcePicker((request) => {
      pickerTitle = request.title;
      resolveDataSourcePicker(request.items[0]!);
    });
    const values = await definition!.dataSource!.onFetch({
      fieldValues: { category: "engineering" },
      blockId: "article-block",
    });
    expect(pickerTitle).toBe("Select Featured Article");
    expect(values).toMatchObject({
      title: "Why Most Design Systems Fail (And How to Fix Yours)",
      author: "Elena Martinez",
    });
  });
});

describe("sceneNeighbours", () => {
  it("walks the same order the rail lists scenes in", () => {
    const railOrder = RAIL_NAV_GROUPS.flatMap(
      (group) => scenesByGroup().get(group) ?? [],
    ).map((scene) => scene.id);
    expect(SCENES.map((scene) => scene.id)).toEqual(railOrder);
  });

  it("crosses from the last scene of one group to the first of the next", () => {
    const { previous, next } = sceneNeighbours("media-on-request");
    expect(previous?.id).toBe("countdown");
    expect(next?.id).toBe("merge-tags");
    expect(next?.group).toBe("personalization");
  });

  it("stops at both ends instead of wrapping", () => {
    expect(sceneNeighbours("minimum").previous).toBeUndefined();
    expect(sceneNeighbours("minimum").next?.id).toBe("fonts");
    const last = SCENES.at(-1)!;
    expect(sceneNeighbours(last.id).next).toBeUndefined();
    expect(sceneNeighbours(last.id).previous?.id).toBe(SCENES.at(-2)!.id);
  });

  it("has no neighbours for an unknown id", () => {
    expect(sceneNeighbours("nope")).toEqual({});
  });
});

describe("catalog copy", () => {
  it("every scene has a short job", () => {
    for (const scene of SCENES) {
      const words = scene.job.trim().split(/\s+/);
      expect(words.length, scene.id).toBeGreaterThanOrEqual(3);
      expect(words.length, scene.id).toBeLessThanOrEqual(8);
      expect(scene.job, scene.id).not.toMatch(/init\(/);
    }
  });

  it("every scene outside the examples has a rail icon", () => {
    const missing = SCENES.filter((s) => s.group !== "examples")
      .map((s) => s.id)
      .filter((id) => !(id in SCENE_ICONS));
    expect(missing).toEqual([]);
  });

  it("no rail icon points at a scene that does not exist", () => {
    const stale = Object.keys(SCENE_ICONS).filter((id) => !getScene(id));
    expect(stale).toEqual([]);
  });
});

describe("importer order", () => {
  it("follows the docs sidebar's migration guides", () => {
    const config = readFileSync(
      join(import.meta.dirname, "../../docs/.vitepress/config.ts"),
      "utf8",
    );
    const docsOrder = [
      ...new Set(
        [...config.matchAll(/"\/guide\/migration-from-([a-z-]+)"/g)].map(
          (match) => `import-${match[1]}`,
        ),
      ),
    ];
    const playgroundOrder = SCENES.filter((s) => s.group === "import").map(
      (s) => s.id,
    );
    expect(docsOrder).toHaveLength(8);
    expect(playgroundOrder).toEqual(docsOrder);
  });
});

describe("sceneHref", () => {
  it("keeps the host shadowDom pin and drops other query keys", () => {
    expect(sceneHref("templates", "shadowDom=0&readonly=1")).toBe(
      "/scenes/templates?shadowDom=0",
    );
    expect(sceneHref("minimum")).toBe("/scenes/minimum");
  });
});

describe("snippet honesty", () => {
  it.each(SCENES.map((s) => s.id))(
    "%s snippet names every config() key",
    (id) => {
      const scene = getScene(id);
      if (!scene) throw new Error(`missing ${id}`);
      const ctx = { search: new URLSearchParams() };
      const cfg = scene.config(ctx);
      const missing = snippetContainsKeys(scene.snippet, configKeys(cfg));
      expect(missing).toEqual([]);
      expect(scene.snippet).toContain("init(");
      expect(scene.snippet).toContain("container");
      expect(scene.snippet).not.toContain("tpl-playground");
      expect(scene.snippet).not.toContain("__tplPlayground");
    },
  );

  it("Chamaileon snippet does not bind convert() to window.document", () => {
    const snippet = getScene("import-chamaileon")?.snippet ?? "";
    expect(snippet).toContain("chamaileonJson");
    expect(snippet).not.toMatch(/convertChamaileonTemplate\(\s*document\s*\)/);
  });

  it.each(IMPORT_IDS)(
    "%s snippet is convertXTemplate + init({ content }), not a playground API",
    (id) => {
      const scene = getScene(id);
      if (!scene) throw new Error(`missing ${id}`);
      expect(scene.snippet).toContain(IMPORT_CONVERT_FN[id]);
      expect(scene.snippet).toContain("init(");
      expect(scene.snippet).toMatch(/content\s*[,}]/);
      expect(scene.snippet).not.toContain("setContent");
      expect(scene.snippet).not.toContain("tpl-playground");
      expect(scene.snippet).not.toContain("__tplPlayground");
    },
  );
});

const SEE_IT_GROUPS = new Set([
  "minimum",
  "configure",
  "personalization",
  "backend",
]);
const setupScenes = SCENES.filter((scene) => SEE_IT_GROUPS.has(scene.group));
type SceneCopies = Record<
  string,
  { title: string; seeIt: string; note?: string } | undefined
>;
const COPIES = [
  ["en", en.scenes as SceneCopies],
  ["de", de.scenes as SceneCopies],
] as const;

describe("see-it copy", () => {
  it.each(COPIES)(
    "%s says what every setup changes, and only setups",
    (_locale, copies) => {
      // Importers and examples keep their summary: what they show is the email.
      expect(Object.keys(copies).sort()).toEqual(
        setupScenes.map((scene) => scene.id).sort(),
      );
      for (const scene of setupScenes) {
        expect(copies[scene.id]?.seeIt, scene.id).toMatch(/\S/);
      }
    },
  );

  it.each(COPIES)(
    "%s gives a setup its own note exactly when it points somewhere",
    (_locale, copies) => {
      for (const scene of setupScenes) {
        expect(copies[scene.id]?.note !== undefined, scene.id).toBe(
          scene.pointer !== undefined,
        );
      }
    },
  );

  it.each(COPIES)("%s keeps each note to a glance", (_locale, copies) => {
    for (const [id, copy] of Object.entries(copies)) {
      if (!copy?.note) continue;
      expect(copy.note.split(/\s+/).length, id).toBeLessThanOrEqual(3);
    }
  });

  it.each(COPIES)("%s pairs every backtick", (_locale, copies) => {
    // An odd one would set the rest of the line in the code face.
    for (const [id, copy] of Object.entries(copies)) {
      expect(copy!.seeIt.split("`").length % 2, id).toBe(1);
    }
  });

  it("points from setups only", () => {
    for (const scene of SCENES.filter((s) => !SEE_IT_GROUPS.has(s.group))) {
      expect(scene.pointer, scene.id).toBeUndefined();
    }
  });

  it.each(
    setupScenes
      .filter((scene) => scene.pointer)
      .map((scene) => [scene.id, scene.pointer!] as const),
  )("%s points by a stable hook and replaces a real note", (_id, pointer) => {
    expect(pointer.selector).not.toMatch(/\.tpl[-:]/);
    if (pointer.replaces) {
      expect(NOTE_IDS).toContain(pointer.replaces);
      expect(pointer.replaces).not.toBe("scene");
    }
  });

  it("sets backticked spans in the code face", () => {
    expect(codeSpans("MJML from `toMjml()`, HTML from `compileMjml`.")).toEqual(
      [
        { text: "MJML from ", code: false },
        { text: "toMjml()", code: true },
        { text: ", HTML from ", code: false },
        { text: "compileMjml", code: true },
        { text: ".", code: false },
      ],
    );
    expect(plainText("from `toMjml()`")).toBe("from toMjml()");
  });
});

const pickerScenes = SCENES.filter((scene) => scene.valuePicker);

describe("value pickers", () => {
  it("the i18n scene picks its locale", () => {
    expect(pickerScenes.map((scene) => scene.id)).toEqual(["i18n"]);
    expect(getScene("i18n")!.valuePicker).toEqual({
      param: "uiLocale",
      fallback: "de",
      values: "editor-locales",
    });
  });

  it.each(pickerScenes.map((scene) => [scene.id, scene] as const))(
    "%s shows its canonical snippet at the default value",
    (_id, scene) => {
      const none = { search: new URLSearchParams() };
      expect(scene.snippetFor?.(none)).toBe(scene.snippet);
    },
  );

  it.each(pickerScenes.map((scene) => [scene.id, scene] as const))(
    "%s sets the picked value in its snippet, config and content",
    (_id, scene) => {
      const { param, fallback } = scene.valuePicker!;
      const ctx = { search: new URLSearchParams({ [param]: "fr" }) };
      expect(scene.snippetFor!(ctx)).toContain(`${param}: "fr"`);
      expect(scene.snippetFor!(ctx)).not.toContain(`${param}: "${fallback}"`);
      expect(scene.config(ctx)).toMatchObject({ [param]: "fr" });
      expect(scene.content?.(ctx).settings.locale).toBe("fr");
    },
  );

  it("labels a locale by its code and its own name", () => {
    expect(localeLabel("fr")).toBe("fr · Français");
    expect(localeLabel("ja")).toBe("ja · 日本語");
    expect(localeLabel("pt-BR")).toBe("pt-BR · Português (Brasil)");
  });
});

describe("scene titles", () => {
  it("names every setup in English exactly as the registry does", () => {
    // The registry title feeds llms.txt and the agent pages; the English
    // copy must not drift from it.
    for (const scene of setupScenes) {
      expect((en.scenes as SceneCopies)[scene.id]?.title, scene.id).toBe(
        scene.title,
      );
    }
  });

  it("names every setup in German", () => {
    for (const scene of setupScenes) {
      expect((de.scenes as SceneCopies)[scene.id]?.title, scene.id).toMatch(
        /\S/,
      );
    }
  });

  it("keeps importer and example names, which are brands and emails", () => {
    const copies = de.scenes as SceneCopies;
    expect(sceneTitle(getScene("fonts")!, copies)).toBe("Schriftarten");
    expect(sceneTitle(getScene("import-unlayer")!, copies)).toBe("Unlayer");
    expect(sceneTitle(getScene("example-launchpad-launch")!, copies)).toBe(
      "Launchpad launch",
    );
  });
});

describe("AI scene", () => {
  const scene = getScene("ai")!;
  const context = (query = "") => ({ search: new URLSearchParams(query) });

  it("offers the issues and disabled-alt-text variants with shareable queries", () => {
    expect(scene.variants).toEqual(
      expect.arrayContaining([
        { name: "With issues", query: { issues: "1" } },
        { name: "Without alt text", query: { issues: "1", noAltText: "1" } },
      ]),
    );
  });

  it("keeps the default storage canvas free of the added lint targets", () => {
    const content = scene.content!(context());
    const original = storageCanvas();
    expect(content.settings).toEqual(original.settings);
    // Factory ids are new on each call; compare the authored content instead.
    const withoutIds = (value: unknown) =>
      JSON.parse(
        JSON.stringify(value, (key, item) => (key === "id" ? undefined : item)),
      );
    expect(withoutIds(content)).toEqual(withoutIds(original));
  });

  it("reports the real vague-link, domain-mismatch and missing-alt findings on exactly the scene targets", () => {
    vi.stubGlobal(
      "location",
      new URL("https://playground.templatical.test/scenes/ai"),
    );
    try {
      const content = scene.content!(context("issues=1"));
      const issues = lintTemplate(content);
      const targets = (ruleId: string) =>
        issues
          .filter((issue) => issue.ruleId === ruleId)
          .map((issue) => issue.blockId);
      expect(targets("a11y.link-vague-text")).toEqual(["ai-vague-link"]);
      expect(targets("deliverability.link-text-domain-mismatch")).toEqual([
        "ai-domain-link",
      ]);
      expect(targets("a11y.img-missing-alt")).toEqual([
        "ai-image-1",
        "ai-image-2",
        "ai-image-3",
      ]);
      const images = content.blocks.filter((block) => block.type === "image");
      expect(images).toHaveLength(3);
      for (const image of images) {
        const url = new URL(image.src);
        expect(url.origin).toBe("https://playground.templatical.test");
        expect(url.pathname).toMatch(/^\/examples\/.+\.png$/);
        expect(
          existsSync(join(import.meta.dirname, "../public", url.pathname)),
        ).toBe(true);
        expect(image.alt ?? "").toBe("");
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("disables only altText with noAltText=1", () => {
    const provider = scene.config(context("noAltText=1")).ai!;
    expect(provider.altText).toBe(false);
    expect(provider.fixFinding).toBeTypeOf("function");
    expect(provider.chat).toBeTypeOf("function");
    expect(provider.rewrite).toBeTypeOf("function");
    expect(scene.config(context()).ai!.altText).toBeTypeOf("function");
  });

  it("replaces the canvas with one setContent for an attached design and explains placeholders", async () => {
    const provider = scene.config(context()).ai!;
    if (!provider.chat) throw new Error("Chat must be enabled");
    const content = storageCanvas();
    const editor = createStandInEditor(content);
    const result = await provider.chat(
      {
        templateId: "ai",
        locale: null,
        sessionId: "scene-test",
        revision: null,
        mergeTags: { syntax: "liquid", tags: [] },
        content,
        message: "Build this email from the attached design.",
        selectedBlockId: null,
        attachments: [
          {
            name: "design.png",
            kind: "image",
            file: new Blob(["png"], { type: "image/png" }),
          },
        ],
      },
      editor.handlers(),
      new AbortController().signal,
    );
    expect(editor.applied).toHaveLength(1);
    expect(editor.applied[0]).toHaveLength(1);
    // The snapshot names no schemaVersion, so the canvas keeps its own.
    const { schemaVersion, ...snapshot } = editor.content;
    expect(schemaVersion).toBe(1);
    expect(editor.applied[0][0]).toEqual({
      op: "setContent",
      content: snapshot,
    });
    expect(editor.applied[0][0]).not.toHaveProperty("parent");
    expect(editor.applied[0][0]).not.toHaveProperty("after");
    expect(editor.content.blocks[0]).toMatchObject({
      type: "title",
      content: "<p>Built from your design</p>",
    });
    expect(result.text).toBe(
      "Built the email from your design. Pictures are placeholders.",
    );
  });
});
