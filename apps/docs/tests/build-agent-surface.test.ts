import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, sep } from "node:path";
import type { DefaultTheme, HeadConfig, TransformContext } from "vitepress";
import config from "../.vitepress/config";
// @ts-expect-error — plain .mjs generator, no types
import {
  buildOutputs,
  collectPages,
  copyMarkdownSources,
  groupOf,
  inlineSnippetIncludes,
  renderIndex,
  SITE_URL,
  snippetIncludes,
} from "../scripts/build-agent-surface.mjs";
// @ts-expect-error — plain .mjs generator, no types
import { archivePath, renderArchiveMarkdown } from "../scripts/build-changelog.mjs";

const DOCS = join(import.meta.dirname, "..");

/**
 * The head entries the config's own transformHead hook emits for one page.
 * The hook reads `pageData.filePath` (where the markdown twin lives) and
 * `pageData.relativePath` (the page's own URL). With no `rewrites` configured
 * the two are the same path, so one argument supplies both and the rest of the
 * build context is left out rather than faked.
 */
async function headEntriesFor(filePath: string): Promise<HeadConfig[] | void> {
  const { transformHead } = config;
  if (!transformHead) throw new Error(".vitepress/config.ts has no transformHead hook");
  return transformHead({
    pageData: { filePath, relativePath: filePath },
  } as unknown as TransformContext);
}

/** The head entry that advertises a page's raw-markdown twin. */
function alternate(href: string): HeadConfig {
  return ["link", { rel: "alternate", type: "text/markdown", href }];
}

/** The committed index, which is what an agent actually fetches. */
function committedIndex(): string {
  return readFileSync(join(DOCS, "public/llms.txt"), "utf8");
}

/** Every page url the index links to, in the order it lists them. */
function indexEntryUrls(index: string): string[] {
  return [...index.matchAll(/^- \[[^\]]*]\((https:\/\/[^)]+)\):/gm)].map(([, url]) => url);
}

/**
 * The source file behind a page url, by the rule the index states: append
 * `.md`, or `index.md` when the url ends in `/`. Relative to the docs root, so
 * it resolves against the source tree and needs no build.
 */
function markdownTwinOf(url: string): string {
  const path = url.slice(SITE_URL.length).replace(/^\//, "");
  return path === "" || path.endsWith("/") ? `${path}index.md` : `${path}.md`;
}

const REPO_ROOT = join(DOCS, "..", "..");

/**
 * The two trees where the raw-markdown convention is documented, walked rather
 * than listed file by file so a new site under either is covered with no edit
 * here. Deliberately not repo-wide: elsewhere, `.md` beside a word like
 * "append" is ordinary prose about markdown files and would false-positive.
 */
const RULE_ROOTS = [DOCS, join(REPO_ROOT, "skills/templatical")];
const RULE_SKIP_DIRS = new Set(["node_modules", "dist", "cache", "coverage"]);
const RULE_EXTENSIONS = new Set([".ts", ".mjs", ".js", ".md", ".txt", ".json", ".vue"]);

/**
 * Text stating the append-`.md` half of the rule, which must always be paired
 * with the `index.md` half. The `(?<!\w)` before the extension is what keeps a
 * markdown link out: `[blocks.md](blocks.md)` after the word "adding" is the
 * only false positive these two trees produce, and the rule itself always
 * writes a bare `.md` rather than one attached to a filename.
 */
const STATES_THE_RULE =
  /(?:append|appended|plus|add)[^.\n]{0,70}(?<!\w)\.md|(?<!\w)\.md[^.\n]{0,70}append/i;

/**
 * How far from a rule statement the `index.md` half may sit. Both halves have
 * to travel together — a reader who finds the first one stops reading.
 */
const RULE_CONTEXT_LINES = 3;

/**
 * Every line in those trees that states the append-`.md` half of the rule,
 * each with whether the `index.md` half sits near enough to travel with it.
 */
function ruleStatements(): { at: string; text: string; statesIndexCase: boolean }[] {
  const found: { at: string; text: string; statesIndexCase: boolean }[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const abs = join(dir, entry);
      if (statSync(abs).isDirectory()) {
        if (!RULE_SKIP_DIRS.has(entry)) walk(abs);
        continue;
      }
      if (!RULE_EXTENSIONS.has(extname(entry))) continue;
      const lines = readFileSync(abs, "utf8").split("\n");
      lines.forEach((line, i) => {
        if (!STATES_THE_RULE.test(line)) return;
        const context = lines
          .slice(Math.max(0, i - RULE_CONTEXT_LINES), i + RULE_CONTEXT_LINES + 1)
          .join("\n");
        found.push({
          at: `${relative(REPO_ROOT, abs).split(sep).join("/")}:${i + 1}`,
          text: line.trim(),
          statesIndexCase: context.includes("index.md"),
        });
      });
    }
  };
  for (const root of RULE_ROOTS) walk(root);
  return found;
}

/** Write a fixture file at `root/relPath`, creating any parent dirs it needs. */
function writeFixtureFile(root: string, relPath: string, content: string) {
  const abs = join(root, ...relPath.split("/"));
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
}

/** Every file under `root`, as paths relative to it, POSIX-separated. */
function listFilesRecursively(root: string, base = root): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root)) {
    const abs = join(root, entry);
    if (statSync(abs).isDirectory()) {
      out.push(...listFilesRecursively(abs, base));
    } else {
      out.push(relative(base, abs).split(sep).join("/"));
    }
  }
  return out;
}

describe("groupOf", () => {
  it("groups by top-level directory", () => {
    expect(groupOf("guide/theming.md")).toBe("Guide");
    expect(groupOf("backend/templates.md")).toBe("Connect your backend");
  });

  it("titles a directory it has no override for", () => {
    expect(groupOf("brand-new-section/page.md")).toBe("Brand New Section");
  });

  it("puts root-level pages in Overview", () => {
    expect(groupOf("index.md")).toBe("Overview");
    expect(groupOf("license-faq.md")).toBe("Overview");
  });
});

describe("collectPages", () => {
  it.each([
    "https://docs.templatical.com/backend/ai",
    "https://docs.templatical.com/api/ai-kit",
    "https://docs.templatical.com/guide/bring-your-own-ai",
  ])("publishes the bring-your-own AI page %s in both agent outputs", (url) => {
    const { index, full } = buildOutputs();
    expect(indexEntryUrls(index)).toContain(url);
    expect(full).toContain(`Source: ${url}\n`);
  });

  it("finds every English page except the generated changelog", () => {
    const pages = collectPages(DOCS);
    const paths = pages.map((p) => p.path);
    expect(paths).toContain("guide/theming.md");
    expect(paths).toContain("index.md");
    expect(paths).not.toContain("changelog.md");
    expect(paths).not.toContain("guide/keyboard.md");
  });

  it("excludes the German mirror", () => {
    expect(collectPages(DOCS).some((p) => p.path.startsWith("de/"))).toBe(false);
  });

  it("finds no cloud pages in the live docs tree", () => {
    expect(collectPages(DOCS).some((p) => p.path.startsWith("cloud/"))).toBe(
      false,
    );
  });

  it("indexes a cloud/ page when one exists, with no directory exclusion", () => {
    const srcDir = mkdtempSync(join(tmpdir(), "agent-surface-cloud-"));
    const page = join(srcDir, "cloud", "getting-started.md");
    mkdirSync(dirname(page), { recursive: true });
    writeFileSync(
      page,
      "---\ndescription: A page under cloud/ is ordinary docs.\n---\n\n# Getting Started\n\nBody.\n",
    );
    try {
      expect(collectPages(srcDir).map((p: { path: string }) => p.path)).toEqual([
        "cloud/getting-started.md",
      ]);
    } finally {
      rmSync(srcDir, { recursive: true, force: true });
    }
  });

  describe("frontmatter", () => {
    function collectOne(source: string) {
      const srcDir = mkdtempSync(join(tmpdir(), "agent-surface-frontmatter-"));
      writeFileSync(join(srcDir, "page.md"), source);
      try {
        return collectPages(srcDir);
      } finally {
        rmSync(srcDir, { recursive: true, force: true });
      }
    }

    it("reads a page with CRLF line endings", () => {
      const [page] = collectOne(
        "---\r\ntitle: Windows\r\ndescription: Saved with CRLF.\r\n---\r\n\r\nBody.\r\n",
      );
      expect(page.title).toBe("Windows");
      expect(page.description).toBe("Saved with CRLF.");
    });

    it("ignores nested keys, so a hero's title is not the page's", () => {
      const [page] = collectOne(
        "---\ndescription: Home.\nhero:\n  title: Hero text\n  description: Hero line\n---\n\n# Real title\n",
      );
      expect(page.title).toBe("Real title");
      expect(page.description).toBe("Home.");
    });

    it("throws, naming the file, on a block-scalar description", () => {
      expect(() =>
        collectOne("---\ndescription: >-\n  Configure the editor.\n---\n\nBody.\n"),
      ).toThrow("page.md: frontmatter description is a YAML block scalar");
    });

    it("throws on a description continued on an indented line", () => {
      expect(() =>
        collectOne("---\ndescription: Configure\n  the editor.\n---\n\nBody.\n"),
      ).toThrow("page.md: frontmatter description continues on an indented line");
    });

    it("skips an indented comment line after a one-line value", () => {
      const [page] = collectOne(
        "---\ndescription: Configure the editor.\n  # Editorial note\n---\n\nBody.\n",
      );
      expect(page.description).toBe("Configure the editor.");
    });

    it("throws on a continuation after a blank line", () => {
      expect(() =>
        collectOne("---\ndescription: Configure\n\n  the editor.\n---\n\nBody.\n"),
      ).toThrow("page.md: frontmatter description continues on an indented line");
    });

    it("reads the next top-level key after a blank line", () => {
      const [page] = collectOne(
        "---\ndescription: Configure the editor.\n\ntitle: Setup\n---\n\nBody.\n",
      );
      expect(page.description).toBe("Configure the editor.");
      expect(page.title).toBe("Setup");
    });

    it("keeps a lone quote character as the value", () => {
      const [page] = collectOne("---\ndescription: '\n---\n\nBody.\n");
      expect(page.description).toBe("'");
    });
  });

  it("excludes pages marked llms: false", () => {
    expect(collectPages(DOCS).some((p) => p.path === "guide/keyboard.md")).toBe(
      false,
    );
  });

  // The changelog generator writes one archive page per earlier major. Old
  // majors' notes describe APIs an agent must not write against, and the
  // archive carries no description, so collecting it would also throw.
  it("leaves out the changelog archive page the changelog generator writes", () => {
    const srcDir = mkdtempSync(join(tmpdir(), "agent-surface-archive-"));
    try {
      writeFileSync(join(srcDir, "page.md"), "---\ndescription: Kept.\n---\n\n# Kept\n");
      const archive = join(srcDir, archivePath(0));
      mkdirSync(dirname(archive), { recursive: true });
      writeFileSync(
        archive,
        renderArchiveMarkdown(0, [{ version: "0.9.0", changes: [] }], new Map()),
      );
      expect(collectPages(srcDir).map((p: { path: string }) => p.path)).toEqual(["page.md"]);
    } finally {
      rmSync(srcDir, { recursive: true, force: true });
    }
  });

  it("builds extensionless absolute urls, matching cleanUrls", () => {
    const theming = collectPages(DOCS).find((p) => p.path === "guide/theming.md");
    expect(theming?.url).toBe(`${SITE_URL}/guide/theming`);
  });

  it("maps a directory index to its directory url, not to /index", () => {
    const qualityIndex = collectPages(DOCS).find((p) => p.path === "quality/index.md");
    expect(qualityIndex?.url).toBe(`${SITE_URL}/quality/`);
  });

  it("maps the home page to the site root", () => {
    expect(collectPages(DOCS).find((p) => p.path === "index.md")?.url).toBe(`${SITE_URL}/`);
  });

  it("reads title and description from frontmatter", () => {
    const theming = collectPages(DOCS).find((p) => p.path === "guide/theming.md");
    expect(theming?.title).toBe("Theming");
    expect(theming?.description).toContain("CSS variables");
  });

  it("throws, naming the file, when a page has no description", () => {
    // The generator is the enforcement point: a page added without a
    // description must fail the build rather than silently vanish from the
    // index, which is how an index quietly stops covering the docs.
    expect(() => collectPages(join(import.meta.dirname, "fixtures/no-description"))).toThrow(
      /missing-description\.md/,
    );
  });

  it("uses the site title for the home page when it has no frontmatter title or H1", () => {
    const pages = collectPages(DOCS);
    const homePage = pages.find((p) => p.path === "index.md");
    expect(homePage?.title).toBe("Templatical");
    expect(homePage?.title).not.toBe("index.md");
  });

  it("derives a title from the page path when there is no frontmatter title or H1", () => {
    const pages = collectPages(join(import.meta.dirname, "fixtures/no-title-no-h1"));
    const page = pages.find((p) => p.path === "some-new-page.md");
    expect(page?.title).toBe("Some New Page");
    expect(page?.title).not.toBe("some-new-page.md");
  });

  it("derives a nested index's title from its directory, not a literal null or a path with a slash", () => {
    // widgets/index.md carries no title field and no body H1, so the title
    // falls back to its parent directory segment, title-cased. A directory
    // index is not the root page, so it does not fall through to SITE_TITLE,
    // and its "index" basename must not leak into the title as a literal
    // string or as part of a path fragment like "Widgets/index".
    const pages = collectPages(join(import.meta.dirname, "fixtures/nested-titleless"));
    const page = pages.find((p) => p.path === "widgets/index.md");
    expect(page?.title).toBe("Widgets");
    expect(page?.title).not.toBe("Widgets/index");
  });
});

describe("renderIndex", () => {
  it("emits one link line per page, with its description", () => {
    const out = renderIndex(
      [
        {
          path: "guide/theming.md",
          url: `${SITE_URL}/guide/theming`,
          group: "Guide",
          title: "Theming",
          description: "Customize the editor.",
          body: "",
        },
      ],
      { version: "0.30.0" },
    );
    expect(out).toContain("## Guide");
    expect(out).toContain(`- [Theming](${SITE_URL}/guide/theming): Customize the editor.`);
  });

  it("states the SDK version the docs describe", () => {
    const out = renderIndex([], { version: "0.30.0" });
    expect(out).toContain("0.30.0");
  });
});

describe("the committed artifacts", () => {
  it("llms.txt is what the generator produces", () => {
    const { index } = buildOutputs();
    expect(readFileSync(join(DOCS, "public/llms.txt"), "utf8")).toBe(index);
  });

  it("llms-full.txt is what the generator produces", () => {
    const { full } = buildOutputs();
    expect(readFileSync(join(DOCS, "public/llms-full.txt"), "utf8")).toBe(full);
  });

  it("llms-meta.json is what the generator produces", () => {
    const { meta } = buildOutputs();
    expect(JSON.parse(readFileSync(join(DOCS, "public/llms-meta.json"), "utf8"))).toEqual(meta);
  });

  it("excludes the changelog from the full corpus, which is most of the bytes", () => {
    const { full } = buildOutputs();
    // Release history belongs in public/changelog.json, not the task corpus.
    // Check the excluded content itself so ordinary docs growth needs no
    // absolute size cap or periodic threshold changes.
    const changelog = readFileSync(join(DOCS, "changelog.md"), "utf8");
    const releaseHeadings = changelog.match(/^## \d+\.\d+\.\d+\S*$/gm) ?? [];
    expect(releaseHeadings.length).toBeGreaterThan(0);
    expect(full).not.toContain("Version Packages");
    for (const heading of releaseHeadings) {
      expect(full).not.toContain(heading);
    }
  });

  it("shows a page's entry with exactly one heading, not the body's own leading H1 too", () => {
    // The generator strips the body's H1 so the index heading is the only
    // one. License has no other ATX h1 in the body (unlike Installation,
    // whose examples contain `# pnpm-workspace.yaml`), so a regression is a
    // second `# License` rather than a different title.
    const { full } = buildOutputs();
    const sourceLine = `Source: ${SITE_URL}/license-faq`;
    const sourceIndex = full.indexOf(sourceLine);
    const entryStart = full.lastIndexOf("\n---\n", sourceIndex) + 1;
    const entryEnd = full.indexOf("\n---\n", sourceIndex);
    const entry = full.slice(entryStart, entryEnd === -1 ? full.length : entryEnd);
    const headingLines = entry.split("\n").filter((line) => line.startsWith("# "));
    expect(headingLines).toEqual(["# License"]);
  });

  it("does not list Cloud pages in the committed index or full corpus", () => {
    const { index, full } = buildOutputs();
    expect(index).not.toContain("## Cloud");
    expect(index).not.toMatch(/docs\.templatical\.com\/cloud\//);
    expect(full).not.toMatch(/docs\.templatical\.com\/cloud\//);
  });

  it("reports the SDK version from the editor package, not a literal", () => {
    const { meta } = buildOutputs();
    const editor = JSON.parse(
      readFileSync(join(DOCS, "../../packages/editor/package.json"), "utf8"),
    );
    expect(meta.sdkVersion).toBe(editor.version);
  });
});

describe("the buildEnd hook", () => {
  it("is configured, so pages are fetchable as raw markdown", () => {
    // Rendered HTML mangles this product's own syntax: {{ tag }} compiles as a
    // Vue interpolation and markdown-it-attrs eats a trailing {% if %}. Serving
    // source markdown is the fix, and it is what an agent should fetch.
    const config = readFileSync(join(DOCS, ".vitepress/config.ts"), "utf8");
    expect(config).toContain("buildEnd");
    expect(config).toContain("copyMarkdownSources");
  });
});

describe("the transformHead hook", () => {
  const fallbackSocial: HeadConfig[] = [
    ["meta", { property: "og:title", content: "Templatical — Drag-and-Drop Email Editor" }],
    ["meta", { property: "og:description", content: "Production-ready drag-and-drop email editor. Merge tags, custom blocks, dark mode, and MJML output." }],
    ["meta", { name: "twitter:title", content: "Templatical — Drag-and-Drop Email Editor" }],
    ["meta", { name: "twitter:description", content: "Production-ready drag-and-drop email editor. Merge tags, custom blocks, dark mode, and MJML output." }],
  ];
  // buildEnd writes the twin; this hook is what tells a reader it exists.
  // robots.txt advertises the convention to crawlers, but an agent that lands
  // on a rendered page never fetches robots.txt — the in-band <link> is the
  // only signal it gets.
  it("is wired, so a page carries the signal and not just the file", async () => {
    // Asserted through the hook's own output rather than `typeof` — a type
    // check passes for a hook that is wired and emits nothing, which is the
    // failure this case exists to catch. A root-level page, the one shape the
    // four cases below do not cover.
    expect(await headEntriesFor("license-faq.md")).toContainEqual(alternate("/license-faq.md"));
  });

  it("advertises the twin beside canonical, og:url and social metadata", async () => {
    // The one case that pins the hook's whole output, so an unexpected head
    // entry fails here. The other cases pin only the twin's href;
    // docs-seo.test.ts owns per-page canonical and social values.
    const url = "https://docs.templatical.com/getting-started/installation";
    expect(await headEntriesFor("getting-started/installation.md")).toEqual([
      ...fallbackSocial,
      alternate("/getting-started/installation.md"),
      ["link", { rel: "canonical", href: url }],
      ["meta", { property: "og:url", content: url }],
    ]);
  });

  it("points a directory index at its own index.md, not at the url it is served from", async () => {
    // copyMarkdownSources writes each twin at its source path, so this page's
    // twin keeps its index.md basename while cleanUrls serves the page at
    // /guide/widgets/.
    // Deriving the href from the url instead of the source path yields
    // /guide/widgets/.md, which is nothing.
    expect(await headEntriesFor("guide/widgets/index.md")).toContainEqual(
      alternate("/guide/widgets/index.md"),
    );
  });

  it("points the home page at /index.md, not at the site root", async () => {
    expect(await headEntriesFor("index.md")).toContainEqual(alternate("/index.md"));
  });

  it("keeps the locale prefix, so a German page points at the German source", async () => {
    // copyMarkdownSources covers de/ — it is the generated index that is
    // English-only — so the German tree has twins of its own.
    expect(await headEntriesFor("de/guide/theming.md")).toContainEqual(
      alternate("/de/guide/theming.md"),
    );
  });

  it("emits only fallback social metadata for a virtual page without a source", async () => {
    // VitePress renders 404.html from a built-in page whose filePath is empty;
    // there is no 404.md in the docs tree for copyMarkdownSources to copy, so
    // a link there would advertise a file that does not exist.
    expect(await headEntriesFor("")).toEqual(fallbackSocial);
  });
});

describe("the visible index link", () => {
  /** The items of one sidebar group, looked up by locale, scope and heading. */
  function sidebarGroup(
    locale: string,
    scope: string,
    heading: string,
  ): DefaultTheme.SidebarItem[] {
    const sidebar = config.locales?.[locale]?.themeConfig?.sidebar;
    if (!sidebar || Array.isArray(sidebar)) {
      throw new Error(`the ${locale} locale has no per-scope sidebar`);
    }
    const groups = sidebar[scope];
    if (!Array.isArray(groups)) throw new Error(`no sidebar is configured for ${scope}`);
    const group = groups.find((entry) => entry.text === heading);
    // Not `?? []`: a renamed heading would then read as an empty group, and the
    // failure would claim the llms.txt entry was deleted rather than that the
    // group it lives in no longer answers to this name.
    if (!group?.items) throw new Error(`${scope} has no "${heading}" sidebar group with items`);
    return group.items;
  }

  // The per-page <link> serves an agent; this is the same surface made visible
  // to a reader. Both locales, because apps/docs mirrors have no CI parity
  // check — nothing else would catch one of them missing it.
  it("sits in the English Resources group", () => {
    expect(sidebarGroup("root", "/", "Resources")).toContainEqual({
      text: "llms.txt",
      link: "/llms.txt",
    });
  });

  it("sits in the German Resources group, at the same English index", () => {
    // Deliberately no /de/ prefix, unlike every other link in that group:
    // build-agent-surface.mjs skips de/, so /de/llms.txt does not exist and
    // the docs build's dead-link gate does not read theme-config links.
    expect(sidebarGroup("de", "/de/", "Ressourcen")).toContainEqual({
      text: "llms.txt",
      link: "/llms.txt",
    });
  });
});

describe("copyMarkdownSources", () => {
  // A page with frontmatter and a merge-tag token, used to prove the copy is
  // byte-for-byte — this function must not transform content other than
  // inlining `<<<` includes.
  const NESTED_FIXTURE = `---
title: Nested
description: A nested fixture page with frontmatter and a merge-tag token.
---

# Nested

Hello {{ first_name }}, your order {{ order.id }} shipped.
`;

  let srcDir: string;
  let destDir: string;

  beforeEach(() => {
    srcDir = mkdtempSync(join(tmpdir(), "agent-surface-src-"));
    destDir = mkdtempSync(join(tmpdir(), "agent-surface-dest-"));

    // Root-level page.
    writeFixtureFile(srcDir, "root.md", "# Root\n\nRoot page content.\n");
    // Nested page — proves the destination directory is created — and
    // carries frontmatter plus merge-tag tokens for the byte-identical check.
    writeFixtureFile(srcDir, "guide/nested.md", NESTED_FIXTURE);
    // de/ is the one SKIP_DIRS inversion: copied as raw markdown even though
    // the generated index omits it. cloud/ is an ordinary directory here, so
    // its page is copied too. Every other skipped dir is not walked at all.
    writeFixtureFile(srcDir, "de/root.md", "# Root (DE)\n\nGerman root content.\n");
    writeFixtureFile(srcDir, "de/guide/nested.md", "# Nested (DE)\n\nGerman nested content.\n");
    writeFixtureFile(
      srcDir,
      "cloud/getting-started.md",
      "# Getting Started\n\nCloud fixture.\n",
    );
    // One page under each SKIP_DIRS entry other than "de" — none may reach
    // the output, and their containing directory is never even walked.
    writeFixtureFile(srcDir, "node_modules/skip.md", "# Skip\n\nnode_modules.\n");
    writeFixtureFile(srcDir, ".vitepress/skip.md", "# Skip\n\n.vitepress.\n");
    writeFixtureFile(srcDir, "public/skip.md", "# Skip\n\npublic.\n");
    writeFixtureFile(srcDir, "tests/skip.md", "# Skip\n\ntests.\n");
    writeFixtureFile(srcDir, "scripts/skip.md", "# Skip\n\nscripts.\n");
    // Non-.md files, at top level and inside a copied directory — prove the
    // extension filter operates independently of the directory filter.
    writeFixtureFile(srcDir, "readme.txt", "not markdown\n");
    writeFixtureFile(srcDir, "guide/notes.txt", "not markdown either\n");
  });

  afterEach(() => {
    rmSync(srcDir, { recursive: true, force: true });
    rmSync(destDir, { recursive: true, force: true });
  });

  it("returns exactly the markdown pages, excluding every skip-dir except de/", () => {
    const copied = copyMarkdownSources(destDir, srcDir);
    expect([...copied].sort()).toEqual(
      [
        "root.md",
        "guide/nested.md",
        "de/root.md",
        "de/guide/nested.md",
        "cloud/getting-started.md",
      ].sort(),
    );
  });

  it("returns relative, POSIX-separated paths — never a directory prefix or a backslash", () => {
    const copied = copyMarkdownSources(destDir, srcDir);
    for (const path of copied) {
      expect(path.startsWith("/")).toBe(false);
      expect(path.includes("\\")).toBe(false);
    }
    expect(copied).toContain("de/guide/nested.md");
  });

  it("writes exactly the copied pages to the output directory, creating nested dirs as needed", () => {
    copyMarkdownSources(destDir, srcDir);
    const onDisk = listFilesRecursively(destDir);
    expect(onDisk.sort()).toEqual(
      [
        "root.md",
        "guide/nested.md",
        "de/root.md",
        "de/guide/nested.md",
        "cloud/getting-started.md",
      ].sort(),
    );
  });

  it("copies a page's content byte-for-byte, preserving frontmatter and merge-tag tokens", () => {
    copyMarkdownSources(destDir, srcDir);
    const dest = readFileSync(join(destDir, "guide/nested.md"), "utf8");
    expect(dest).toBe(NESTED_FIXTURE);
    expect(dest).toContain("{{ first_name }}");
    expect(dest).toContain("{{ order.id }}");
    expect(dest).toContain("title: Nested");
  });
});

describe("crawler surface", () => {
  it("configures a sitemap with the canonical hostname", () => {
    const config = readFileSync(join(DOCS, ".vitepress/config.ts"), "utf8");
    expect(config).toContain("sitemap");
    expect(config).toContain("https://docs.templatical.com");
  });

  it("ships a robots.txt that points crawlers at the index", () => {
    const robots = readFileSync(join(DOCS, "public/robots.txt"), "utf8");
    expect(robots).toContain("Sitemap: https://docs.templatical.com/sitemap.xml");
    expect(robots).toContain("Allow: /");
  });

  it("declares every content use as allowed, inside the catch-all group", () => {
    // A Content-Signal line applies to the User-agent group it sits in, so it
    // must follow `User-agent: *` before any other group starts.
    const robots = readFileSync(join(DOCS, "public/robots.txt"), "utf8");
    const directives = robots
      .split("\n")
      .filter((line) => line.trim() !== "" && !line.startsWith("#"));
    expect(directives.slice(0, 2)).toEqual([
      "User-agent: *",
      "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    ]);
    expect(directives.filter((line) => line.startsWith("User-agent:"))).toEqual(["User-agent: *"]);
  });
});

describe("the raw-markdown rule the index states", () => {
  it("resolves every entry to a source file that exists", () => {
    // The rule is only worth what is checked. "Append `.md`" alone held for
    // most entries and named nothing for the seven whose url ends in `/` —
    // /backend/.md against the real /backend/index.md. Resolved against the
    // source tree rather than dist, so this needs no build.
    const urls = indexEntryUrls(committedIndex());
    expect(urls).toHaveLength(collectPages(DOCS).length);
    const missing = urls
      .map((url) => ({ url, twin: markdownTwinOf(url) }))
      .filter(({ twin }) => !existsSync(join(DOCS, twin)));
    expect(missing).toEqual([]);
  });

  it("needs its index.md branch — a bare .md on a directory url names nothing", () => {
    // Without this the case above passes for a rule that has silently stopped
    // covering directory urls, because a rule can only be wrong about entries
    // the index still emits.
    const directoryUrls = indexEntryUrls(committedIndex()).filter((url) => url.endsWith("/"));
    const indexPages = collectPages(DOCS).filter(
      (page: { path: string }) => page.path === "index.md" || page.path.endsWith("/index.md"),
    );
    expect(indexPages.length).toBeGreaterThan(0);
    expect(directoryUrls).toHaveLength(indexPages.length);
    for (const url of directoryUrls) {
      const bare = `${url.slice(SITE_URL.length).replace(/^\//, "")}.md`;
      expect(existsSync(join(DOCS, bare))).toBe(false);
      expect(existsSync(join(DOCS, markdownTwinOf(url)))).toBe(true);
    }
  });
});

describe("wherever the raw-markdown rule is stated, it is stated in full", () => {
  // One rule, three audiences: the index an agent fetches, the comment a
  // crawler operator reads, and the skill's own fetch procedure. Each must
  // carry the `index.md` case, because "append `.md`" alone is a 404 on every
  // directory url. `index.md` appears nowhere else in any of the three, so its
  // presence is the whole signal.
  it("the index states it, in the sentence the generator writes", () => {
    // Asserted on the committed artifact rather than the generator's source:
    // `index.md` occurs several times in that module for unrelated reasons,
    // and the freshness case above already binds the two together.
    expect(committedIndex()).toContain(
      "append `.md` to its URL, or `index.md` when the URL ends in `/`",
    );
  });

  it("robots.txt states it", () => {
    expect(readFileSync(join(DOCS, "public/robots.txt"), "utf8")).toContain("index.md");
  });

  it("the skill's docs island states it", () => {
    // Checked from here rather than the skill's own suite: the failure being
    // guarded is these three drifting apart, and only one place sees all three.
    const island = readFileSync(
      join(REPO_ROOT, "skills/templatical/reference/docs.md"),
      "utf8",
    );
    expect(island).toContain("index.md");
  });

  it("and no other comment or page states the append-`.md` half on its own", () => {
    // The three cases above are the positive obligation: each shipped artifact
    // has to state the rule at all. This is the negative one, and it is a scan
    // rather than a fourth path because the two sites it was added for were
    // code comments — one of them four lines from a comment that had the rule
    // right. A list would have to grow every time a new site appears; the scan
    // covers one that nobody thought to add.
    const statements = ruleStatements();
    // Non-vacuity: a broken regex or a wrong root yields an empty list, which
    // would otherwise satisfy the filter below without reading anything.
    const files = statements.map(({ at }) => at.split(":")[0]);
    expect(files).toContain("apps/docs/scripts/build-agent-surface.mjs");
    expect(files).toContain("skills/templatical/reference/docs.md");
    expect(statements.filter((statement) => !statement.statesIndexCase)).toEqual([]);
  });
});

describe("build wiring", () => {
  it("the docs build regenerates the agent surface first", () => {
    // Otherwise a plain `vitepress build` can ship a stale index, and the
    // freshness test only catches it on the next test run.
    const pkg = JSON.parse(readFileSync(join(DOCS, "package.json"), "utf8"));
    expect(pkg.scripts.build).toContain("build:agent-surface");
  });
});

describe("snippet includes", () => {
  let docsDir: string;
  const page = (rel: string) => join(docsDir, rel);

  beforeEach(() => {
    docsDir = mkdtempSync(join(tmpdir(), "agent-surface-snippets-"));
    writeFixtureFile(docsDir, "snippets/hello.ts", "export const hello = 1;\n");
    writeFixtureFile(docsDir, "snippets/ticks.txt", "Use ```` for fences.\n");
    writeFixtureFile(docsDir, "snippets/[id]/route.ts", "export {};\n");
    writeFixtureFile(docsDir, "guide/local.vue", "<template><p>Hi</p></template>\n");
  });

  afterEach(() => {
    rmSync(docsDir, { recursive: true, force: true });
  });

  it("replaces an @/ include with a fence holding the file, typed by its extension", () => {
    expect(
      inlineSnippetIncludes("Before\n\n<<< @/snippets/hello.ts\n\nAfter", page("guide/page.md"), docsDir),
    ).toBe("Before\n\n```ts\nexport const hello = 1;\n```\n\nAfter");
  });

  it("resolves a relative include from the including page's directory", () => {
    expect(inlineSnippetIncludes("<<< ./local.vue", page("guide/page.md"), docsDir)).toBe(
      "```vue\n<template><p>Hi</p></template>\n```",
    );
  });

  it("keeps a bracketed path segment, which is part of the file's path", () => {
    expect(snippetIncludes("<<< @/snippets/[id]/route.ts")).toEqual(["@/snippets/[id]/route.ts"]);
    expect(inlineSnippetIncludes("<<< @/snippets/[id]/route.ts", page("guide/page.md"), docsDir)).toBe(
      "```ts\nexport {};\n```",
    );
  });

  it("leaves an include inside a fenced code block alone", () => {
    const source = "```md\n<<< @/snippets/hello.ts\n```";
    expect(snippetIncludes(source)).toEqual([]);
    expect(inlineSnippetIncludes(source, page("guide/page.md"), docsDir)).toBe(source);
  });

  it("fences a file with a longer run than any backtick run inside it", () => {
    expect(inlineSnippetIncludes("<<< @/snippets/ticks.txt", page("guide/page.md"), docsDir)).toBe(
      "`````txt\nUse ```` for fences.\n`````",
    );
  });

  it("throws, naming the page, when the included file does not exist", () => {
    expect(() =>
      inlineSnippetIncludes("<<< @/snippets/missing.ts", page("guide/page.md"), docsDir),
    ).toThrow('guide/page.md: "<<< @/snippets/missing.ts" names a file that does not exist');
  });

  it.each(["@/snippets/hello.ts [Title]", "@/snippets/hello.ts{2}", "@/snippets/hello.ts#part"])(
    "throws on a snippet option it would drop: %s",
    (raw) => {
      expect(() => inlineSnippetIncludes(`<<< ${raw}`, page("guide/page.md"), docsDir)).toThrow(
        "Include a bare path.",
      );
    },
  );

  it("inlines includes in the page bodies llms-full.txt is built from", () => {
    writeFixtureFile(
      docsDir,
      "guide/page.md",
      "---\ndescription: A page.\n---\n\n# Page\n\n<<< @/snippets/hello.ts\n",
    );
    const [entry] = collectPages(docsDir);
    expect(entry.body).toBe("# Page\n\n```ts\nexport const hello = 1;\n```");
  });

  it("inlines includes in the raw-markdown twins", () => {
    writeFixtureFile(docsDir, "guide/page.md", "# Page\n\n<<< @/snippets/hello.ts\n");
    const out = mkdtempSync(join(tmpdir(), "agent-surface-twins-"));
    try {
      copyMarkdownSources(out, docsDir);
      expect(readFileSync(join(out, "guide/page.md"), "utf8")).toBe(
        "# Page\n\n```ts\nexport const hello = 1;\n```\n",
      );
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
