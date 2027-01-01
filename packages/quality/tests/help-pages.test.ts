import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createImageBlock,
} from "@templatical/types";
import { formatIssueMessage, getMessages, lintTemplate } from "../src";
import { helpUrl } from "../src/help-url";
import { DEFAULT_DELIVERABILITY_THRESHOLDS } from "../src/types";
import { RULE_IDS } from "../src/rule-ids";

/**
 * The editor's "Learn more" links open the help pages in `apps/docs/help` and
 * `apps/docs/de/help`, written for the person who edits the email. Every rule
 * needs a section there, in both languages, or its link opens nothing.
 */

const DOCS = join(import.meta.dirname, "../../../apps/docs");
const LANGUAGES = [
  { locale: "en", folder: "help" },
  { locale: "de", folder: "de/help" },
] as const;

interface Section {
  /** The page and anchor, as a path on the docs site. */
  path: string;
  anchor: string;
  body: string;
}

function sections(folder: string): Section[] {
  return readdirSync(join(DOCS, folder)).flatMap((file) => {
    const page = `/${folder}/${file.replace(/\.md$/, "")}`;
    const markdown = readFileSync(join(DOCS, folder, file), "utf8");
    return [
      ...markdown.matchAll(
        /^#{2,3} .+ \{#([^}]+)\}\n([\s\S]*?)(?=^#{2,3} |(?![\s\S]))/gm,
      ),
    ].map(([, anchor, body]) => ({ path: `${page}#${anchor}`, anchor, body }));
  });
}

/** Every wording a message can take: plural entries hold one per form. */
function wordings(message: unknown): string[] {
  return typeof message === "string"
    ? [message]
    : Object.values(message as Record<string, string>);
}

function matches(quote: string, wording: string): boolean {
  const pattern = wording
    .split(/\{\w+\}/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".+");
  return new RegExp(`^${pattern}$`).test(quote);
}

describe.each(LANGUAGES)("help pages ($locale)", ({ locale, folder }) => {
  const all = sections(folder);

  it("has exactly one section per rule, where the rule's link points", () => {
    const linked = RULE_IDS.map((id) => new URL(helpUrl(id, locale))).map(
      ({ pathname, hash }) => `${pathname}${hash}`,
    );
    expect(all.map(({ path }) => path).sort()).toEqual(linked.sort());
  });

  it("says what each issue means and how to fix it", () => {
    const required =
      locale === "de"
        ? ["**Was es bedeutet.**", "**So beheben Sie es"]
        : ["**What it means.**", "**How to fix it"];
    for (const { anchor, body } of all)
      for (const part of required) expect(body, anchor).toContain(part);
  });

  it("quotes the messages the editor shows", () => {
    const messages = getMessages(locale) as Record<
      string,
      { message: unknown }
    >;
    const quoted = all.flatMap(({ anchor, body }) => {
      const quote = /^> \*(.+)\*$/m.exec(body)?.[1].replaceAll("&lt;", "<");
      return quote ? [{ id: anchor.replace("-", "."), quote }] : [];
    });
    expect(quoted.length).toBeGreaterThan(0);
    for (const { id, quote } of quoted)
      expect(
        wordings(messages[id].message).some((text) => matches(quote, text)),
        `${id}: ${quote}`,
      ).toBe(true);
  });

  it("quotes the default text limit", () => {
    const { body } = all.find(
      ({ anchor }) => anchor === "deliverability-low-text",
    )!;
    expect(body).toContain(
      formatIssueMessage(
        "deliverability.low-text",
        { count: 40, min: DEFAULT_DELIVERABILITY_THRESHOLDS.minTextLength },
        locale,
      ).message,
    );
  });
});

describe("issue.reference", () => {
  const content = {
    ...createDefaultTemplateContent(),
    blocks: [createImageBlock({ src: "https://example.com/a.png", alt: "" })],
  };
  const reference = (messageLocale?: string) =>
    lintTemplate(content, { messageLocale }).find(
      ({ ruleId }) => ruleId === "a11y.img-missing-alt",
    )?.reference;

  it("opens the help page in the message language", () => {
    const page = "help/accessibility#a11y-img-missing-alt";
    expect(reference()).toBe(`https://docs.templatical.com/${page}`);
    expect(reference("de")).toBe(`https://docs.templatical.com/de/${page}`);
    expect(reference("de-AT")).toBe(`https://docs.templatical.com/de/${page}`);
    expect(reference("fr")).toBe(`https://docs.templatical.com/${page}`);
  });
});
