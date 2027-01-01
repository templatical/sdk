// @vitest-environment happy-dom
//
// `lint.references` through the real `Editor.vue` and the real linter: a test
// that provides the resolver itself can't see a dropped config hop.
import { afterEach, describe, expect, it, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import {
  createDefaultTemplateContent,
  createImageBlock,
} from "@templatical/types";
import { lintTemplate } from "@templatical/quality";
import Editor from "../src/Editor.vue";
import type { EditorLintOptions, LintIssue } from "../src/index";
import { useFonts } from "../src/composables";
import { loadTranslations } from "../src/i18n";

let wrapper: VueWrapper | undefined;
afterEach(() => wrapper?.unmount());

/** Each listed issue's rule id and its "Learn more" URL, or null without one. */
async function openIssues(
  lint: EditorLintOptions | undefined,
  onError?: (error: Error) => void,
): Promise<Record<string, string | null>> {
  const content = createDefaultTemplateContent();
  content.blocks = [
    createImageBlock({ src: "https://cdn.example.com/a.png", alt: "" }),
  ];
  const mounted = mount(Editor, {
    props: {
      config: {
        container: document.createElement("div"),
        content,
        ...(lint ? { lint } : {}),
        ...(onError ? { onError } : {}),
      },
      translations: await loadTranslations("en"),
      fontsManager: useFonts(undefined),
    } as never,
    global: { stubs: { teleport: true } },
  });
  wrapper = mounted;
  await mounted.find("#tpl-tab-issues").trigger("click");
  const panel = () => mounted.find("#tpl-tabpanel-issues");
  await vi.waitFor(
    () => expect(panel().text()).toContain("a11y.img-missing-alt"),
    { timeout: 15_000 },
  );
  return Object.fromEntries(
    panel()
      .findAll("li")
      .map((row) => {
        const link = row.find('[data-testid="issue-learn-more"]');
        return [
          row.find("p:nth-of-type(3)").text(),
          link.exists() ? (link.attributes("href") ?? "no href") : null,
        ];
      }),
  );
}

describe("lint.references through init's config", () => {
  it("links to the issue's own reference when unset", async () => {
    const links = await openIssues(undefined);
    const issue = lintTemplate({
      ...createDefaultTemplateContent(),
      blocks: [
        createImageBlock({ src: "https://cdn.example.com/a.png", alt: "" }),
      ],
    }).find(({ ruleId }) => ruleId === "a11y.img-missing-alt")!;
    expect(issue.reference).toMatch(/^https:/);
    expect(links["a11y.img-missing-alt"]).toBe(issue.reference);
    expect(Object.values(links)).not.toContain(null);
  });

  it("hides every link for false and keeps the issues", async () => {
    const links = await openIssues({ references: false });
    expect(Object.keys(links).length).toBeGreaterThan(1);
    expect(new Set(Object.values(links))).toEqual(new Set([null]));
  });

  it("uses the host's URL and hides the link where it returns null", async () => {
    const links = await openIssues({
      references: (issue: LintIssue) =>
        issue.ruleId === "a11y.img-missing-alt"
          ? "https://help.example.com/alt-text"
          : null,
    });
    const { "a11y.img-missing-alt": alt, ...others } = links;
    expect(alt).toBe("https://help.example.com/alt-text");
    expect(Object.keys(others).length).toBeGreaterThan(0);
    expect(new Set(Object.values(others))).toEqual(new Set([null]));
  });

  it("never renders a link without an address when the host's answer changes", async () => {
    const answered = new Set<string>();
    const links = await openIssues({
      references: ({ ruleId }: LintIssue) => {
        if (answered.has(ruleId)) return null;
        answered.add(ruleId);
        return `https://help.example.com/${ruleId}`;
      },
    });
    for (const [ruleId, href] of Object.entries(links)) {
      expect([null, `https://help.example.com/${ruleId}`]).toContain(href);
    }
  });

  it("reports a throwing host function to onError and shows no link", async () => {
    const onError = vi.fn();
    const links = await openIssues(
      {
        references: () => {
          throw new Error("no help page");
        },
      },
      onError,
    );
    expect(links["a11y.img-missing-alt"]).toBeNull();
    expect(onError).toHaveBeenCalledWith(new Error("no help page"));
  });
});
