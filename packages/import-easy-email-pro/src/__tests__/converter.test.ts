import { SdkError } from "@templatical/types";
/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type {
  Block,
  ButtonBlock,
  DividerBlock,
  ImageBlock,
  ParagraphBlock,
  SectionBlock,
} from "@templatical/types";
import { convertEasyEmailProTemplate } from "../converter";
import type {
  EasyEmailProDocument,
  EasyEmailProNode,
  EasyEmailProPage,
} from "../types";
import example1 from "./fixtures/example-1.json" with { type: "json" };

const EMPTY_PAGE: EasyEmailProPage = {
  type: "page",
  data: {},
  attributes: {},
  children: [],
};

const EMPTY_WARNING =
  "No convertible content was found in the Easy Email Pro page. Check that page.children holds at least one standard-section.";

function pageWithParagraph(
  extra: Partial<EasyEmailProPage> = {},
): EasyEmailProPage {
  return {
    type: "page",
    data: extra.data ?? {},
    attributes: extra.attributes ?? {},
    children: [
      {
        type: "standard-section",
        data: {},
        attributes: {},
        children: [
          {
            type: "standard-column",
            data: {},
            attributes: {},
            children: [
              {
                type: "standard-paragraph",
                data: {},
                attributes: {},
                children: [{ text: "Hi" }],
              },
            ],
          },
        ],
      },
    ],
  };
}

const INVALID_MESSAGE =
  "Invalid Easy Email Pro template: expected a page JSON object (EmailTemplate { subject, content } or the page element).";
const OSS_MESSAGE =
  "Invalid Easy Email Pro template: this looks like open-source Easy Email JSON, not Easy Email Pro (expected standard-* children).";

describe("convertEasyEmailProTemplate input guards", () => {
  it("reports expansion-budget references as unresolved", () => {
    const page = pageWithParagraph({
      data: { variables: [{ name: "name", value: "x".repeat(10_000) }] },
    });
    page.children![0].attributes = {
      "background-url": "$var(name)".repeat(10),
    };
    const { report } = convertEasyEmailProTemplate(page);
    expect(report.warnings).toContain(
      "Resolved 6 $var() values, 4 left unresolved.",
    );
  });
  it("throws a typed message for a non-object input", () => {
    expect(() => convertEasyEmailProTemplate(42 as never)).toThrow(
      INVALID_MESSAGE,
    );
  });

  it("throws the same message for unparseable JSON", () => {
    expect(() => convertEasyEmailProTemplate("{")).toThrow(INVALID_MESSAGE);
  });

  it("throws when type is missing", () => {
    expect(() =>
      convertEasyEmailProTemplate({ children: [] } as never),
    ).toThrow(INVALID_MESSAGE);
  });

  it("throws on an Unlayer-shaped object rather than importing it", () => {
    expect(() =>
      convertEasyEmailProTemplate({ body: { rows: [] } } as never),
    ).toThrow(INVALID_MESSAGE);
  });

  it("throws a dedicated message for OSS Easy Email JSON", () => {
    expect(() =>
      convertEasyEmailProTemplate({
        subject: "Hi",
        content: {
          type: "page",
          children: [{ type: "section", children: [] }],
        },
      } as never),
    ).toThrow(OSS_MESSAGE);
  });

  it("accepts a JSON string of a bare page", () => {
    const { content } = convertEasyEmailProTemplate(JSON.stringify(EMPTY_PAGE));
    expect(content.blocks).toEqual([]);
  });

  it("accepts the EmailTemplate envelope", () => {
    const { content } = convertEasyEmailProTemplate({
      subject: "Welcome",
      content: EMPTY_PAGE,
    });
    expect(content.blocks).toEqual([]);
  });

  it("ignores sibling html and mjml keys on the envelope", () => {
    const { content } = convertEasyEmailProTemplate({
      subject: "Welcome",
      content: EMPTY_PAGE,
      html: "<html></html>",
      mjml: "<mjml></mjml>",
    });
    expect(content.blocks).toEqual([]);
  });

  it("warns when the page has no convertible content", () => {
    const { report } = convertEasyEmailProTemplate(EMPTY_PAGE);
    expect(report.warnings).toEqual([EMPTY_WARNING]);
    expect(report.summary).toEqual({
      total: 0,
      converted: 0,
      approximated: 0,
      htmlFallback: 0,
      skipped: 0,
    });
  });

  it("defaults every setting when the page declares none", () => {
    const { content } = convertEasyEmailProTemplate(EMPTY_PAGE);
    expect(content.settings.width).toBe(600);
    expect(content.settings.backgroundColor).toBe("#ffffff");
    expect(content.settings.fontFamily).toBe("Arial");
    expect(content.settings.textColor).toBe("#1a1a1a");
    expect(content.settings.linkUnderline).toBe(true);
    expect(content.settings.locale).toBe("en");
    expect("preheaderText" in content.settings).toBe(false);
    expect("linkColor" in content.settings).toBe(false);
  });

  it("warns once when subject is non-empty", () => {
    const { report } = convertEasyEmailProTemplate({
      subject: "Welcome to Easy Email Pro",
      content: EMPTY_PAGE,
    });
    expect(report.warnings).toContain(
      'Document subject "Welcome to Easy Email Pro" has no TemplateSettings field and was dropped.',
    );
  });
});

describe("settings and walk", () => {
  it("resolves $var on page background-color", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {
        variables: [{ name: "primary-color", value: "#8C9A80", type: "color" }],
      },
      attributes: { "background-color": "$var(primary-color)", width: "600px" },
      children: [],
    });
    expect(content.settings.backgroundColor).toBe("#8c9a80");
    expect(content.settings.width).toBe(600);
    expect(report.warnings).toEqual([
      "Resolved 1 $var() values, 0 left unresolved.",
      EMPTY_WARNING,
    ]);
  });

  it("warns once with resolved and unresolved $var counts", () => {
    const { report } = convertEasyEmailProTemplate(
      pageWithParagraph({
        data: {
          variables: [
            { name: "primary-color", value: "#8C9A80", type: "color" },
          ],
        },
        attributes: {
          "background-color": "$var(primary-color)",
          "link-color": "$var(missing)",
        },
      }),
    );
    expect(report.warnings).toEqual([
      "Resolved 1 $var() values, 1 left unresolved.",
    ]);
  });

  it("does not warn about $var when none were substituted", () => {
    const { report } = convertEasyEmailProTemplate(pageWithParagraph());
    expect(report.warnings.filter((w) => w.includes("$var"))).toEqual([]);
  });

  it("bakes blockAttributes paragraph color into content HTML", () => {
    const { content } = convertEasyEmailProTemplate(
      pageWithParagraph({
        data: {
          blockAttributes: { "standard-paragraph": { color: "#FFFFFF" } },
        },
      }),
    );
    const section = content.blocks[0] as SectionBlock;
    const para = section.children[0][0] as ParagraphBlock;
    expect(para.content).toBe('<p style="color: #ffffff">Hi</p>');
  });

  it("does not swap content-background-color onto settings.backgroundColor", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {
        "background-color": "#f5f5f5",
        "content-background-color": "#ffffff",
      },
      children: [
        {
          type: "standard-section",
          data: {},
          attributes: {},
          children: [
            {
              type: "standard-column",
              data: {},
              attributes: {},
              children: [
                {
                  type: "standard-paragraph",
                  data: {},
                  attributes: {},
                  children: [{ text: "Hi" }],
                },
              ],
            },
          ],
        },
      ],
    });
    expect(content.settings.backgroundColor).toBe("#f5f5f5");
    expect(content.blocks[0].type).toBe("section");
    expect(
      (content.blocks[0] as { styles: { backgroundColor?: string } }).styles
        .backgroundColor,
    ).toBe("#ffffff");
  });

  it("reads globalAttributes font-family, a built-in's own stack as the bare name", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      data: { globalAttributes: { "font-family": "Georgia, serif" } },
      attributes: {},
      children: [],
    });
    expect(content.settings.fontFamily).toBe("Georgia");
  });

  it("re-quotes a double-quoted page font stack", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      data: {
        globalAttributes: {
          "font-family": '"Helvetica Neue", Arial, sans-serif',
        },
      },
      attributes: {},
      children: [],
    });
    expect(content.settings.fontFamily).toBe(
      "'Helvetica Neue', Arial, sans-serif",
    );
  });

  it("falls back to the default font for a page font a browser would drop", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      data: { globalAttributes: { "font-family": "inherit" } },
      attributes: {},
      children: [],
    });
    expect(content.settings.fontFamily).toBe("Arial");
  });

  it("warns once when headStyles is a non-empty array", () => {
    const { report } = convertEasyEmailProTemplate({
      type: "page",
      data: { headStyles: [{ content: ".x { color: red; }" }] },
      attributes: {},
      children: [],
    });
    expect(report.warnings).toContain(
      "Dropped headStyles — Templatical templates have no document-level head-style table.",
    );
    expect(
      report.warnings.filter((w) => w.includes("headStyles")),
    ).toHaveLength(1);
  });

  it("warns once when headStyles is a non-empty object", () => {
    const { report } = convertEasyEmailProTemplate({
      type: "page",
      data: { headStyles: { content: "a { color: blue; }" } },
      attributes: {},
      children: [],
    });
    expect(
      report.warnings.filter((w) => w.includes("headStyles")),
    ).toHaveLength(1);
  });

  it("skips empty logic and approximates logic with children", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-section",
          data: {},
          attributes: {},
          logic: { condition: "user.vip" },
          children: [
            {
              type: "standard-column",
              data: {},
              attributes: {},
              children: [
                {
                  type: "standard-paragraph",
                  data: {},
                  attributes: {},
                  children: [{ text: "VIP" }],
                },
              ],
            },
          ],
        },
        {
          type: "standard-section",
          data: {},
          attributes: {},
          logic: { iteration: { dataSource: "products" } },
          children: [],
        },
      ],
    });
    expect(content.blocks).toHaveLength(1);
    expect(report.entries.some((e) => e.status === "skipped")).toBe(true);
    expect(
      report.entries.some(
        (e) =>
          e.status === "approximated" && String(e.note).includes("user.vip"),
      ),
    ).toBe(true);
  });

  it("walks a widget's children with its own input table", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      data: {
        variables: [{ name: "primary-color", value: "#8C9A80", type: "color" }],
      },
      attributes: {},
      children: [
        {
          type: "section_widget",
          data: { input: { "primary-color": "#d3943c" } },
          attributes: {},
          children: [
            {
              type: "standard-section",
              data: {},
              attributes: {},
              children: [
                {
                  type: "standard-column",
                  data: {},
                  attributes: {},
                  children: [
                    {
                      type: "standard-button",
                      data: { content: "Button" },
                      attributes: { "background-color": "$var(primary-color)" },
                      children: [{ text: "Click" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    const section = content.blocks[0] as {
      children: Array<Array<{ backgroundColor?: string; text?: string }>>;
    };
    expect(section.children[0][0].text).toBe("Click");
    expect(section.children[0][0].backgroundColor).toBe("#d3943c");
  });

  it("warns once when any node carried mobileAttributes", () => {
    const { report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-section",
          data: {},
          attributes: {},
          mobileAttributes: { "padding-top": "10px" },
          children: [
            {
              type: "standard-column",
              data: {},
              attributes: {},
              children: [
                {
                  type: "standard-paragraph",
                  data: {},
                  attributes: {},
                  children: [{ text: "Hi" }],
                },
              ],
            },
          ],
        },
      ],
    });
    expect(report.warnings).toContain(
      "mobileAttributes were dropped: the importer doesn't map Easy Email Pro's mobile values, so phones show the desktop values.",
    );
    expect(
      report.warnings.filter((w) => w.includes("mobileAttributes")),
    ).toHaveLength(1);
  });

  it("wraps a page-level standard-text in a one-column section", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-text",
          data: {},
          attributes: {},
          children: [{ text: "Loose text" }],
        },
      ],
    });
    expect(content.blocks).toHaveLength(1);
    const section = content.blocks[0] as SectionBlock;
    expect(section.type).toBe("section");
    expect(section.columns).toBe("1");
    expect(section.children[0].map((b) => b.type)).toEqual(["paragraph"]);
    expect((section.children[0][0] as ParagraphBlock).content).toBe(
      "Loose text",
    );
    expect(report.summary.htmlFallback).toBe(0);
  });

  it("loads the hand-authored example-1 fixture", () => {
    const { content } = convertEasyEmailProTemplate(
      example1 as EasyEmailProDocument,
    );
    expect(content.blocks.map((b) => b.type)).toEqual(["section"]);
    const section = content.blocks[0] as SectionBlock;
    expect(section.columns).toBe("2");
    expect(section.children).toHaveLength(2);
    const leaves = section.children.flat();
    const filled = leaves.find(
      (b): b is ButtonBlock =>
        b.type === "button" && b.backgroundColor === "#c5900c",
    );
    const outlined = leaves.find(
      (b): b is ButtonBlock =>
        b.type === "button" && b.backgroundColor === "#ffffff",
    );
    expect(filled?.backgroundColor).toBe("#c5900c");
    expect(outlined?.backgroundColor).toBe("#ffffff");
  });
});

function textSection(text: string): EasyEmailProNode {
  return {
    type: "standard-section",
    data: {},
    attributes: {},
    children: [
      {
        type: "standard-column",
        data: {},
        attributes: {},
        children: [
          {
            type: "standard-paragraph",
            data: {},
            attributes: {},
            children: [{ text }],
          },
        ],
      },
    ],
  };
}

function band(
  type: "page-header" | "page-footer",
  content: EasyEmailProNode[],
  extra: Partial<EasyEmailProNode> = {},
): EasyEmailProNode {
  return {
    type,
    data: { content, editable: true },
    attributes: {},
    children: [{ text: "" }],
    ...extra,
  };
}

function paragraphText(block: Block): string {
  const section = block as SectionBlock;
  return (section.children[0][0] as ParagraphBlock).content;
}

describe("page-header and page-footer", () => {
  it("rejects malformed band content when the band has no children field", () => {
    for (const type of ["page-header", "page-footer"]) {
      for (const content of [
        [null],
        [{}],
        [{ type: "standard-section", children: [null] }],
      ]) {
        expect(() =>
          convertEasyEmailProTemplate({
            type: "page",
            children: [{ type, data: { content } }],
          } as never),
        ).toThrow(INVALID_MESSAGE);
      }
    }
  });

  it("converts valid band content when the band has no children field", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        { type: "page-header", data: { content: [textSection("Header")] } },
      ],
    });
    expect(content.blocks.map(paragraphText)).toEqual(["Header"]);
    expect(report.entries).toEqual([
      {
        sourceTag: "standard-section",
        templaticalBlockType: "section",
        status: "converted",
      },
      {
        sourceTag: "standard-paragraph",
        templaticalBlockType: "paragraph",
        status: "converted",
      },
    ]);
  });

  it("accepts an empty band with no data or children fields", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      children: [{ type: "page-footer" }],
    });
    expect(content.blocks).toEqual([]);
    expect(report.entries).toEqual([
      {
        sourceTag: "page-footer",
        templaticalBlockType: null,
        status: "skipped",
        note: "An empty page-footer produces nothing.",
      },
    ]);
    expect(report.warnings).toEqual([EMPTY_WARNING]);
  });

  it("converts their sections in order and paints the band onto them", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        band("page-header", [textSection("Header")], {
          attributes: {
            "background-color": "#4a90e2",
            "padding-top": "12px",
            "padding-bottom": "12px",
          },
        }),
        textSection("Body"),
        band("page-footer", [textSection("Footer")]),
      ],
    });
    expect(content.blocks.map((b) => b.type)).toEqual([
      "section",
      "section",
      "section",
    ]);
    expect(content.blocks.map(paragraphText)).toEqual([
      "Header",
      "Body",
      "Footer",
    ]);
    const [header, body, footer] = content.blocks as SectionBlock[];
    expect(header.wrapper).toEqual({
      backgroundColor: "#4a90e2",
      padding: { top: 12, right: 0, bottom: 12, left: 0 },
    });
    expect("wrapper" in body).toBe(false);
    expect(footer.wrapper).toEqual({
      padding: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    expect(report.summary).toEqual({
      total: 6,
      converted: 6,
      approximated: 0,
      htmlFallback: 0,
      skipped: 0,
    });
  });

  it("wraps a bare leaf in the band's content in a section", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        band(
          "page-header",
          [
            {
              type: "standard-image",
              data: {},
              attributes: { src: "https://cdn.test/logo.png", alt: "Logo" },
              children: [{ text: "" }],
            },
          ],
          { attributes: { "background-color": "#FFFFFF" } },
        ),
      ],
    });
    const header = content.blocks[0] as SectionBlock;
    expect(header.type).toBe("section");
    expect(header.children[0].map((b) => b.type)).toEqual(["image"]);
    expect((header.children[0][0] as ImageBlock).src).toBe(
      "https://cdn.test/logo.png",
    );
    expect(header.wrapper?.backgroundColor).toBe("#ffffff");
    expect(report.entries).toEqual([
      {
        sourceTag: "standard-image",
        templaticalBlockType: "image",
        status: "converted",
      },
    ]);
  });

  it("reports a lossy band image over a bare leaf with an entry of its own", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        band(
          "page-header",
          [
            {
              type: "standard-image",
              data: {},
              attributes: { src: "https://cdn.test/logo.png", alt: "Logo" },
              children: [{ text: "" }],
            },
          ],
          {
            attributes: {
              "background-url": "https://cdn.test/band.png",
              "background-size": "50%",
            },
          },
        ),
      ],
    });
    const header = content.blocks[0] as SectionBlock;
    expect(header.wrapper?.backgroundImage).toEqual({
      url: "https://cdn.test/band.png",
      size: "auto",
      position: { x: "center", y: "top" },
      repeat: true,
    });
    expect(report.entries).toEqual([
      {
        sourceTag: "standard-image",
        templaticalBlockType: "image",
        status: "converted",
      },
      {
        sourceTag: "page-header",
        templaticalBlockType: "section",
        status: "approximated",
        note: 'Wrapper background-size "50%" has no exact Templatical equivalent; imported as "auto".',
      },
    ]);
  });

  it("copies the band onto each of several sections and approximates them", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        band("page-footer", [textSection("One"), textSection("Two")], {
          attributes: { "background-color": "#222222" },
        }),
      ],
    });
    expect(content.blocks).toHaveLength(2);
    expect(
      (content.blocks as SectionBlock[]).map((s) => s.wrapper?.backgroundColor),
    ).toEqual(["#222222", "#222222"]);
    const sections = report.entries.filter(
      (e) => e.templaticalBlockType === "section",
    );
    expect(sections).toEqual([
      {
        sourceTag: "standard-section",
        templaticalBlockType: "section",
        status: "approximated",
        note: "page-footer holding 2 sections was applied to each of them — Templatical has no multi-section band.",
      },
      {
        sourceTag: "standard-section",
        templaticalBlockType: "section",
        status: "approximated",
        note: "page-footer holding 2 sections was applied to each of them — Templatical has no multi-section band.",
      },
    ]);
  });

  it("skips an empty band with one entry", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        band("page-header", []),
        band("page-footer", [
          { type: "placeholder", data: {}, attributes: {}, children: [] },
        ]),
        textSection("Body"),
      ],
    });
    expect(content.blocks.map(paragraphText)).toEqual(["Body"]);
    expect(report.entries.filter((e) => e.status === "skipped")).toEqual([
      {
        sourceTag: "page-header",
        templaticalBlockType: null,
        status: "skipped",
        note: "An empty page-header produces nothing.",
      },
      {
        sourceTag: "page-footer",
        templaticalBlockType: null,
        status: "skipped",
        note: "An empty page-footer produces nothing.",
      },
    ]);
  });

  it("converts a band's content under logic rather than skipping it", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        band("page-header", [textSection("VIP header")], {
          logic: { condition: "user.vip" },
        }),
      ],
    });
    expect(content.blocks.map(paragraphText)).toEqual(["VIP header"]);
    expect(report.entries.map((e) => [e.status, e.note])).toEqual([
      ["approximated", "logic user.vip"],
      ["approximated", "logic user.vip"],
    ]);
  });

  it("keeps a styled inner wrapper when the page-header adds no styling", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        band("page-header", [
          {
            type: "standard-wrapper",
            data: {},
            attributes: { "background-color": "#0000ee" },
            children: [textSection("Hello")],
          },
        ]),
      ],
    });
    const header = content.blocks[0] as SectionBlock;
    expect(header.wrapper).toEqual({
      backgroundColor: "#0000ee",
      padding: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    expect(paragraphText(header)).toBe("Hello");
    expect(
      report.entries.filter(
        (entry) => entry.templaticalBlockType === "section",
      ),
    ).toEqual([
      {
        sourceTag: "standard-section",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("reports the inner wrapper styling a styled page-header replaces", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        band(
          "page-header",
          [
            {
              type: "standard-wrapper",
              data: {},
              attributes: { "background-color": "#0000ee" },
              children: [textSection("Hello")],
            },
          ],
          { attributes: { "background-color": "#111111" } },
        ),
      ],
    });
    const header = content.blocks[0] as SectionBlock;
    expect(header.wrapper?.backgroundColor).toBe("#111111");
    expect(
      report.entries.filter(
        (entry) => entry.templaticalBlockType === "section",
      ),
    ).toEqual([
      {
        sourceTag: "standard-section",
        templaticalBlockType: "section",
        status: "approximated",
        note: "Dropped the inner wrapper's background #0000ee; the outer band's styling is kept.",
      },
    ]);
  });

  it("keeps dropped wrapper notes on the right sections across nested page bands", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        band(
          "page-footer",
          [
            band(
              "page-header",
              [
                {
                  type: "standard-wrapper",
                  attributes: { "background-color": "#0000ee" },
                  children: [textSection("Wrapped")],
                },
                {
                  type: "standard-paragraph",
                  children: [{ text: "Bare" }],
                },
              ],
              { attributes: { "background-color": "#111111" } },
            ),
          ],
          { attributes: { "background-color": "#222222" } },
        ),
      ],
    });

    expect(content.blocks.map(paragraphText)).toEqual(["Wrapped", "Bare"]);
    expect(
      (content.blocks as SectionBlock[]).map(
        (section) => section.wrapper?.backgroundColor,
      ),
    ).toEqual(["#222222", "#222222"]);
    expect(report.entries).toEqual([
      {
        sourceTag: "standard-section",
        templaticalBlockType: "section",
        status: "approximated",
        note: "page-header holding 2 sections was applied to each of them — Templatical has no multi-section band. Dropped the inner wrapper's background #0000ee; the outer band's styling is kept. page-footer holding 2 sections was applied to each of them — Templatical has no multi-section band. Dropped the inner wrapper's background #111111; the outer band's styling is kept.",
      },
      {
        sourceTag: "standard-paragraph",
        templaticalBlockType: "paragraph",
        status: "converted",
      },
      {
        sourceTag: "standard-paragraph",
        templaticalBlockType: "paragraph",
        status: "converted",
      },
      {
        sourceTag: "page-footer",
        templaticalBlockType: "section",
        status: "approximated",
        note: "Dropped the inner wrapper's background #111111; the outer band's styling is kept.",
      },
    ]);
  });

  it("warns about mobileAttributes carried inside a band", () => {
    const section = textSection("Header");
    section.mobileAttributes = { "padding-top": "4px" };
    const { report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [band("page-header", [section])],
    });
    expect(report.warnings).toEqual([
      "mobileAttributes were dropped: the importer doesn't map Easy Email Pro's mobile values, so phones show the desktop values.",
    ]);
  });
});

function dividerSection(...widths: string[]): EasyEmailProNode {
  return {
    type: "standard-section",
    data: {},
    attributes: {},
    children: [
      {
        type: "standard-column",
        data: {},
        attributes: {},
        children: widths.map((width) => ({
          type: "standard-divider",
          data: {},
          attributes: { width },
          children: [],
        })),
      },
    ],
  };
}

function dividerWidths(block: Block): Array<DividerBlock["width"]> {
  return ((block as SectionBlock).children[0] as DividerBlock[]).map(
    (divider) => divider.width,
  );
}

describe("reviewed page edge cases", () => {
  it("rejects malformed top-level and nested child lists with the importer error", () => {
    expect(() =>
      convertEasyEmailProTemplate({ type: "page", children: [null] } as never),
    ).toThrow(INVALID_MESSAGE);
    expect(() =>
      convertEasyEmailProTemplate({ type: "page", children: {} } as never),
    ).toThrow(INVALID_MESSAGE);
    expect(() =>
      convertEasyEmailProTemplate({ type: "page", children: [{}] } as never),
    ).toThrow(INVALID_MESSAGE);
    expect(() =>
      convertEasyEmailProTemplate({
        type: "page",
        children: [
          {
            type: "standard-section",
            children: [{ type: "standard-column", children: [null] }],
          },
        ],
      } as never),
    ).toThrow(INVALID_MESSAGE);
  });

  it("accepts an omitted child list as an empty page", () => {
    const { content, report } = convertEasyEmailProTemplate({ type: "page" });
    expect(content.blocks).toEqual([]);
    expect(report.warnings).toEqual([EMPTY_WARNING]);
  });

  it("keeps text-only conditional leaves and reports their lost logic", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        {
          type: "standard-paragraph",
          logic: { condition: "showGreeting" },
          children: [{ text: "Hello" }],
        },
      ],
    });
    expect((content.blocks[0] as SectionBlock).children[0][0]).toMatchObject({
      type: "paragraph",
      content: "Hello",
    });
    expect(report.entries).toContainEqual({
      sourceTag: "standard-paragraph",
      templaticalBlockType: "paragraph",
      status: "approximated",
      note: "logic showGreeting",
    });
  });

  it("keeps a conditional unknown node as its JSON fallback", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        {
          type: "standard-section",
          children: [
            {
              type: "standard-column",
              children: [
                {
                  type: "custom-card",
                  data: { title: "Offer" },
                  logic: { condition: "showOffer" },
                  children: [],
                },
              ],
            },
          ],
        },
      ],
    });
    const section = content.blocks[0] as SectionBlock;
    expect(section.children[0].map((block) => block.type)).toEqual(["html"]);
    expect(JSON.stringify(section.children[0][0])).toContain("Offer");
    const entry = report.entries.find((e) => e.sourceTag === "custom-card");
    expect(entry?.status).toBe("html-fallback");
    expect(entry?.note).toContain("logic showOffer");
  });

  it("reports a conditional column's condition on what it holds", () => {
    const { report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        {
          type: "standard-section",
          children: [
            {
              type: "standard-column",
              logic: { condition: "showOffer" },
              children: [
                {
                  type: "standard-paragraph",
                  children: [{ text: "Offer" }],
                },
                { type: "custom-card", data: { title: "Card" }, children: [] },
              ],
            },
          ],
        },
      ],
    });
    const paragraph = report.entries.find(
      (e) => e.sourceTag === "standard-paragraph",
    );
    expect(paragraph?.status).toBe("approximated");
    expect(paragraph?.note).toBe("logic showOffer");
    const card = report.entries.find((e) => e.sourceTag === "custom-card");
    expect(card?.status).toBe("html-fallback");
    expect(card?.note).toContain("logic showOffer");
  });

  it("reports the condition of a column flattened out of a nested group", () => {
    const { report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        {
          type: "standard-section",
          children: [
            {
              type: "standard-column",
              children: [
                {
                  type: "standard-group",
                  children: [
                    {
                      type: "standard-column",
                      logic: { condition: "showOffer" },
                      children: [
                        {
                          type: "standard-paragraph",
                          children: [{ text: "Offer" }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    const paragraph = report.entries.find(
      (e) => e.sourceTag === "standard-paragraph",
    );
    expect(paragraph?.status).toBe("approximated");
    expect(paragraph?.note).toBe("logic showOffer");
  });

  it("reports the condition of a section's sole group on its columns", () => {
    const { report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        {
          type: "standard-section",
          children: [
            {
              type: "standard-group",
              logic: { condition: "showOffer" },
              children: [
                {
                  type: "standard-column",
                  children: [
                    {
                      type: "standard-paragraph",
                      children: [{ text: "Offer" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    const paragraph = report.entries.find(
      (e) => e.sourceTag === "standard-paragraph",
    );
    expect(paragraph?.status).toBe("approximated");
    expect(paragraph?.note).toBe("logic showOffer");
  });

  it("reports each group's condition when a section holds several groups", () => {
    const group = (condition: string, text: string, extra: object[] = []) => ({
      type: "standard-group",
      logic: { condition },
      children: [
        {
          type: "standard-column",
          children: [{ type: "standard-paragraph", children: [{ text }] }],
        },
        ...extra,
      ],
    });
    const { report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        {
          type: "standard-section",
          children: [
            group("showA", "A"),
            group("showB", "B", [
              { type: "standard-paragraph", children: [{ text: "Loose" }] },
            ]),
          ],
        },
      ],
    });
    const notes = report.entries
      .filter((e) => e.sourceTag === "standard-paragraph")
      .map((e) => [e.status, e.note]);
    expect(notes).toEqual([
      ["approximated", "logic showB"],
      ["approximated", "logic showA"],
      ["approximated", "logic showB"],
    ]);
  });

  it("converts conditional attribute-backed leaves with empty child lists", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        {
          type: "standard-section",
          children: [
            {
              type: "standard-column",
              children: [
                {
                  type: "standard-divider",
                  attributes: { width: "75%" },
                  logic: { condition: "showDivider" },
                  children: [],
                },
                {
                  type: "standard-image",
                  attributes: { src: "https://cdn.test/logo.png" },
                  logic: { condition: "showImage" },
                  children: [],
                },
              ],
            },
          ],
        },
        {
          type: "standard-spacer",
          attributes: { height: "24px" },
          logic: { condition: "showSpacer" },
          children: [],
        },
      ],
    });
    const section = content.blocks[0] as SectionBlock;
    expect(section.children[0].map((block) => block.type)).toEqual([
      "divider",
      "image",
    ]);
    expect((section.children[0][0] as DividerBlock).width).toBe("75%");
    expect((section.children[0][1] as ImageBlock).src).toBe(
      "https://cdn.test/logo.png",
    );
    expect(content.blocks[1]).toMatchObject({
      type: "section",
      children: [[{ type: "spacer", height: 24 }]],
    });
    for (const [sourceTag, type, note] of [
      ["standard-divider", "divider", "logic showDivider"],
      ["standard-image", "image", "logic showImage"],
      ["standard-spacer", "spacer", "logic showSpacer"],
    ]) {
      expect(report.entries).toContainEqual({
        sourceTag,
        templaticalBlockType: type,
        status: "approximated",
        note,
      });
    }
  });

  it("reports dropped logic on leaves inside columns and skips empty logic", () => {
    const page = pageWithParagraph();
    const section = page.children![0] as EasyEmailProNode;
    const column = section.children![0] as EasyEmailProNode;
    const paragraph = column.children![0] as EasyEmailProNode;
    paragraph.logic = { condition: "showGreeting" };
    column.children!.push({
      type: "standard-paragraph",
      logic: { condition: "empty" },
      children: [],
    });
    const { content, report } = convertEasyEmailProTemplate(page);
    expect((content.blocks[0] as SectionBlock).children[0]).toHaveLength(1);
    expect((content.blocks[0] as SectionBlock).children[0][0]).toMatchObject({
      type: "paragraph",
      content: "Hi",
    });
    expect(report.entries).toContainEqual({
      sourceTag: "standard-paragraph",
      templaticalBlockType: "paragraph",
      status: "approximated",
      note: "logic showGreeting",
    });
    expect(report.entries).toContainEqual({
      sourceTag: "standard-paragraph",
      templaticalBlockType: null,
      status: "skipped",
      note: "Skipped empty logic (empty)",
    });
  });

  it("reports logic on nested columns and groups after flattening", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        {
          type: "standard-section",
          children: [
            {
              type: "standard-column",
              children: [
                {
                  type: "standard-column",
                  logic: { condition: "inner" },
                  children: [
                    { type: "standard-paragraph", children: [{ text: "A" }] },
                  ],
                },
                {
                  type: "standard-group",
                  logic: { condition: "group" },
                  children: [
                    {
                      type: "standard-column",
                      children: [
                        {
                          type: "standard-paragraph",
                          children: [{ text: "B" }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    expect(
      (content.blocks[0] as SectionBlock).children[0].map(
        (block) => (block as ParagraphBlock).content,
      ),
    ).toEqual(["A", "B"]);
    expect(report.entries).toContainEqual({
      sourceTag: "standard-paragraph",
      templaticalBlockType: "paragraph",
      status: "approximated",
      note: "logic inner",
    });
    expect(report.entries).toContainEqual({
      sourceTag: "standard-group",
      templaticalBlockType: null,
      status: "approximated",
      note: "nested group flattened (1 columns) logic group",
    });
  });

  it("falls back for a unit-only divider width and keeps zero percent", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      children: [dividerSection("%", "0%")],
    });
    expect(dividerWidths(content.blocks[0])).toEqual(["full", "0%"]);
    expect(
      report.entries.find((entry) => entry.sourceTag === "standard-divider"),
    ).toMatchObject({
      status: "approximated",
      note: 'Divider width "%" is unreadable; imported as full width.',
    });
  });

  it("uses the default page width for non-finite pixel values", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      attributes: { width: "1e309px" },
      children: [],
    });
    expect(content.settings.width).toBe(600);
  });

  it("sizes a divider against a section's padding shorthand", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      children: [
        {
          ...dividerSection("560px", "559px"),
          attributes: { padding: "10px 20px" },
        },
      ],
    });
    expect((content.blocks[0] as SectionBlock).styles.padding).toEqual({
      top: 10,
      right: 20,
      bottom: 10,
      left: 20,
    });
    expect(dividerWidths(content.blocks[0])).toEqual(["full", 559]);
  });
});

describe("custom column widths and percentage buttons", () => {
  function button(
    width: string,
    text: string,
    lineHeight?: string,
  ): EasyEmailProNode {
    return {
      type: "standard-button",
      data: {},
      attributes: {
        "background-color": "#C5900C",
        width,
        ...(lineHeight ? { "line-height": lineHeight } : {}),
      },
      children: [{ text }],
    };
  }

  it("imports a 20/60/20 row and its percentage buttons", () => {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-section",
          data: {},
          attributes: {},
          children: [
            ["20%", button("50%", "A", "36px")],
            ["60%", button("100%", "B")],
            ["20%", button("150%", "C", "tall")],
          ].map(([width, child]) => ({
            type: "standard-column",
            data: {},
            attributes: { width },
            children: [child],
          })) as EasyEmailProNode[],
        },
      ],
    });
    const section = content.blocks[0] as SectionBlock;
    expect(section.columns).toBe("3");
    expect(section.columnWidths).toEqual([20, 60, 20]);
    expect(
      section.children.map((column) => (column[0] as ButtonBlock).width),
    ).toEqual(["50%", "full", "full"]);
    expect(
      section.children.map((column) => (column[0] as ButtonBlock).lineHeight),
    ).toEqual([2.4, undefined, undefined]);
    expect(
      report.entries.map(({ sourceTag, status, note }) => ({
        sourceTag,
        status,
        note,
      })),
    ).toEqual([
      { sourceTag: "standard-section", status: "converted", note: undefined },
      { sourceTag: "standard-button", status: "converted", note: undefined },
      { sourceTag: "standard-button", status: "converted", note: undefined },
      {
        sourceTag: "standard-button",
        status: "approximated",
        note: 'Button width 150% was clamped to 100%. Button line-height "tall" could not be read; imported at 1.2.',
      },
    ]);
  });
});

describe("button font size", () => {
  function buttonOf(
    attributes: Record<string, unknown>,
    data: EasyEmailProPage["data"] = {},
  ) {
    const { content, report } = convertEasyEmailProTemplate({
      type: "page",
      data,
      attributes: {},
      children: [
        {
          type: "standard-section",
          data: {},
          attributes: {},
          children: [
            {
              type: "standard-column",
              data: {},
              attributes: {},
              children: [
                {
                  type: "standard-button",
                  data: {},
                  attributes: { "background-color": "#C5900C", ...attributes },
                  children: [{ text: "Go" }],
                },
              ],
            },
          ],
        },
      ],
    });
    const button = (content.blocks[0] as SectionBlock)
      .children[0][0] as ButtonBlock;
    const entry = report.entries.find((e) => e.sourceTag === "standard-button");
    return {
      fontSize: button.fontSize,
      lineHeight: button.lineHeight,
      status: entry?.status,
      note: entry?.note,
    };
  }

  // 27px over the 18px label is 1.5.
  it("imports a px font size and measures a px line height against it", () => {
    expect(buttonOf({ "font-size": "18px", "line-height": "27px" })).toEqual({
      fontSize: 18,
      lineHeight: 1.5,
      status: "converted",
      note: undefined,
    });
  });

  // 17.6px renders at 18px, and 27px over 18px is 1.5.
  it("rounds the font size and measures a px line height against the rounded size", () => {
    expect(
      buttonOf({ "font-size": "17.6px", "line-height": "27px" }),
    ).toMatchObject({ fontSize: 18, lineHeight: 1.5 });
  });

  it("reads a unitless or numeric font size as px", () => {
    expect(buttonOf({ "font-size": "18" }).fontSize).toBe(18);
    expect(buttonOf({ "font-size": 18 }).fontSize).toBe(18);
  });

  it("reads the font size through the attribute cascade", () => {
    expect(
      buttonOf(
        {},
        { blockAttributes: { "standard-button": { "font-size": "20px" } } },
      ).fontSize,
    ).toBe(20);
    expect(
      buttonOf({}, { categoryAttributes: { BUTTON: { "font-size": "22px" } } })
        .fontSize,
    ).toBe(22);
    expect(
      buttonOf({}, { globalAttributes: { "font-size": "16px" } }).fontSize,
    ).toBe(16);
    expect(
      buttonOf(
        { "font-size": "18px" },
        { blockAttributes: { "standard-button": { "font-size": "20px" } } },
      ).fontSize,
    ).toBe(18);
  });

  it("resolves a $var font size", () => {
    expect(
      buttonOf(
        { "font-size": "$var(buttonSize)" },
        { variables: [{ name: "buttonSize", value: "21px" }] },
      ).fontSize,
    ).toBe(21);
  });

  // With no font size the label keeps the factory 15px, so 30px is 2. An
  // unresolved $var is unset, as every other attribute's is.
  it("keeps the factory 15px for a missing font size, without a note", () => {
    for (const attributes of [{}, { "font-size": "$var(missing)" }]) {
      expect(buttonOf({ ...attributes, "line-height": "30px" })).toEqual({
        fontSize: 15,
        lineHeight: 2,
        status: "converted",
        note: undefined,
      });
    }
  });

  // A stated size it can't use is dropped, so the label is 15px and 30px is 2.
  it("notes a font size it cannot use and imports the label at 15px", () => {
    for (const fontSize of [
      "2em",
      "120%",
      "large",
      "0",
      0,
      "0.4px",
      "-4px",
      "Infinity",
      // Number() reads these as 32 and 10; a font size is decimal px.
      "0x20px",
      "1e1px",
    ]) {
      expect(
        buttonOf({ "font-size": fontSize, "line-height": "30px" }),
      ).toEqual({
        fontSize: 15,
        lineHeight: 2,
        status: "approximated",
        note: `Button font-size "${String(fontSize)}" could not be read; imported at 15px.`,
      });
    }
  });
});

describe("divider width against the page", () => {
  it("measures a column against the page width", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: { width: "500px" },
      children: [dividerSection("500px", "499px", "40%")],
    });
    expect(dividerWidths(content.blocks[0])).toEqual(["full", 499, "40%"]);
  });

  it("quotes at most 80 characters of a widget's logic in its notes", () => {
    const condition = "x".repeat(81);
    const { report } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        {
          type: "section_widget",
          data: { input: {} },
          attributes: {},
          logic: { condition },
          children: [dividerSection("600px")],
        },
      ],
    });
    const notes = report.entries.map((entry) => entry.note ?? "");
    expect(
      notes.some((note) => note.includes(`logic ${"x".repeat(80)}…`)),
    ).toBe(true);
    expect(notes.some((note) => note.includes(condition))).toBe(false);
  });

  it("keeps the page width inside a widget", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        {
          type: "section_widget",
          data: { input: {} },
          attributes: {},
          children: [dividerSection("600px", "599px")],
        },
      ],
    });
    expect(dividerWidths(content.blocks[0])).toEqual(["full", 599]);
  });

  it("narrows the width inside a band's padding", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: [
        band("page-footer", [dividerSection("520px", "519px")], {
          attributes: { "padding-left": "40px", "padding-right": "40px" },
        }),
      ],
    });
    expect(dividerWidths(content.blocks[0])).toEqual(["full", 519]);
  });

  it("measures a page-level divider against the page width", () => {
    const { content } = convertEasyEmailProTemplate({
      type: "page",
      data: {},
      attributes: {},
      children: ["600px", "599px"].map((width) => ({
        type: "standard-divider",
        data: {},
        attributes: { width },
        children: [],
      })),
    });
    expect(content.blocks.map(dividerWidths)).toEqual([["full"], [599]]);
  });
});

const corpus = "/tmp/easy-email-pro-corpus/template1.json";
describe.skipIf(!existsSync(corpus))("corpus template1", () => {
  it("resolves the page background and does not emit countdown", () => {
    const { content } = convertEasyEmailProTemplate(
      readFileSync(corpus, "utf8"),
    );
    expect(content.settings.backgroundColor).toBe("#8c9a80");
    expect(content.blocks.some((b) => b.type === "countdown")).toBe(false);
    expect(content.blocks.length).toBeGreaterThan(0);
  });
});

it("codes invalid import-easy-email-pro source input", () => {
  let refusal: unknown;
  try {
    convertEasyEmailProTemplate({} as never);
  } catch (error) {
    refusal = error;
  }
  expect(refusal).toBeInstanceOf(SdkError);
  expect(refusal).toMatchObject({ code: "invalid_source" });
});
