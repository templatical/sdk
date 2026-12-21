import { SdkError } from "@templatical/types";
import { elementIdIssues } from "@templatical/types";
import { describe, it, expect } from "vitest";
import { convertUnlayerTemplate } from "../converter";
import type {
  UnlayerContentValues,
  UnlayerRow,
  UnlayerTemplate,
} from "../types";
import fixture from "./fixtures/example-1.json" with { type: "json" };

const template = fixture as UnlayerTemplate;

describe("convertUnlayerTemplate", () => {
  it("throws when body.rows is missing", () => {
    expect(() => convertUnlayerTemplate({} as UnlayerTemplate)).toThrowError(
      /body\.rows/,
    );
  });
  it("preserves row and content viewport visibility", () => {
    const { content, report } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1],
            columns: [
              {
                values: {},
                contents: [
                  {
                    type: "text",
                    values: { text: "Mobile", hideDesktop: true },
                  },
                  {
                    type: "text",
                    values: { text: "Desktop", hideMobile: true },
                  },
                  { type: "text", values: { text: "Both" } },
                ],
              },
            ],
            values: { hideDesktop: true, hideMobile: false },
          },
          {
            cells: [1],
            columns: [{ values: {}, contents: [] }],
            values: { hideMobile: true },
          },
        ],
      },
    });
    const [mobile, desktop] = content.blocks;
    if (mobile.type !== "section" || desktop.type !== "section")
      throw new Error("expected sections");
    expect(mobile.visibility).toEqual({ desktop: false, mobile: true });
    expect(desktop.visibility).toEqual({ desktop: true, mobile: false });
    expect(mobile.children[0].map((block) => block.visibility)).toEqual([
      { desktop: false, mobile: true },
      { desktop: true, mobile: false },
      undefined,
    ]);
    expect(report.entries.map((entry) => entry.status)).toEqual([
      "converted",
      "converted",
      "converted",
    ]);
  });
  describe("device hiding in _override", () => {
    function design(
      schemaVersion: number | undefined,
      rowValues: Record<string, unknown>,
      contentValues: Record<string, unknown>,
      columnValues: Record<string, unknown> = {},
    ): UnlayerTemplate {
      return {
        ...(schemaVersion === undefined ? {} : { schemaVersion }),
        body: {
          values: {},
          rows: [
            {
              cells: [1],
              columns: [
                {
                  values: columnValues,
                  contents: [
                    { type: "text", values: { text: "Hi", ...contentValues } },
                  ],
                },
              ],
              values: rowValues,
            },
          ],
        },
      } as UnlayerTemplate;
    }
    function hidden(template: UnlayerTemplate) {
      const { content, report } = convertUnlayerTemplate(template);
      const section = content.blocks[0];
      if (section.type !== "section") throw new Error("expected a section");
      return {
        row: section.visibility,
        block: section.children[0][0].visibility,
        warnings: report.warnings,
      };
    }

    it("reads hideMobile and hideDesktop from _override on rows and blocks", () => {
      const result = hidden(
        design(
          21,
          { _override: { mobile: { hideMobile: true } } },
          { _override: { desktop: { hideDesktop: true } } },
        ),
      );
      expect(result.row).toEqual({ desktop: true, mobile: false });
      expect(result.block).toEqual({ desktop: false, mobile: true });
    });

    it("ignores top-level flags a current design no longer applies", () => {
      const result = hidden(
        design(21, { hideMobile: true }, { hideDesktop: true }),
      );
      expect(result.row).toBeUndefined();
      expect(result.block).toBeUndefined();
    });

    it("applies each top-level flag below the version that moved it", () => {
      // hideMobile moved into _override at schemaVersion 3, hideDesktop at 9.
      const at8 = hidden(
        design(8, { hideMobile: true }, { hideDesktop: true }),
      );
      expect(at8.row).toBeUndefined();
      expect(at8.block).toEqual({ desktop: false, mobile: true });
      const at2 = hidden(design(2, { hideMobile: true }, {}));
      expect(at2.row).toEqual({ desktop: true, mobile: false });
      const at9 = hidden(design(9, {}, { hideDesktop: true }));
      expect(at9.block).toBeUndefined();
    });

    it("applies top-level flags when the design has no schemaVersion", () => {
      const result = hidden(
        design(undefined, { hideMobile: true }, { hideDesktop: true }),
      );
      expect(result.row).toEqual({ desktop: true, mobile: false });
      expect(result.block).toEqual({ desktop: false, mobile: true });
    });

    it("lets _override win over a top-level flag", () => {
      const result = hidden(
        design(
          undefined,
          { hideMobile: true, _override: { mobile: { hideMobile: false } } },
          {},
        ),
      );
      expect(result.row).toBeUndefined();
    });

    it("warns once about tablet and column hiding it cannot keep", () => {
      const TABLET =
        "Tablet hiding was dropped: Templatical shows a block on desktop and mobile only.";
      const COLUMN =
        "Column hiding was dropped: Templatical hides sections and blocks, not columns.";
      const tablet = { _override: { tablet: { hideTablet: true } } };
      const dropped = (template: UnlayerTemplate) =>
        hidden(template).warnings.filter((warning) => /hid/i.test(warning));

      const result = hidden(
        design(21, tablet, tablet, {
          _override: { mobile: { hideMobile: true } },
        }),
      );
      expect(result.row).toBeUndefined();
      expect(result.block).toBeUndefined();
      expect(
        dropped(
          design(21, tablet, tablet, {
            _override: { mobile: { hideMobile: true } },
          }),
        ),
      ).toEqual([TABLET, COLUMN]);
      expect(dropped(design(21, tablet, {}))).toEqual([TABLET]);
      expect(dropped(design(21, {}, tablet))).toEqual([TABLET]);
      expect(dropped(design(21, {}, {}, tablet))).toEqual([TABLET]);
      expect(
        dropped(
          design(21, {}, {}, { _override: { desktop: { hideDesktop: true } } }),
        ),
      ).toEqual([COLUMN]);
      expect(dropped(design(21, {}, {}))).toEqual([]);

      const entry = convertUnlayerTemplate(design(21, {}, tablet)).report
        .entries[0];
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "Tablet hiding was dropped; the block shows on tablets.",
      );
      expect(
        convertUnlayerTemplate(design(21, tablet, {})).report.entries[0].status,
      ).toBe("converted");

      const timer = convertUnlayerTemplate({
        schemaVersion: 21,
        body: {
          values: {},
          rows: [
            {
              cells: [1],
              columns: [
                {
                  values: {},
                  contents: [
                    { type: "timer", values: tablet },
                    { type: "form", values: tablet },
                  ],
                },
              ],
              values: {},
            },
          ],
        },
      } as UnlayerTemplate).report.entries;
      expect(timer.map((item) => item.status)).toEqual([
        "html-fallback",
        "skipped",
      ]);
      expect(timer[0].note).toMatch(/Tablet hiding was dropped/);
      expect(timer[1].note).not.toMatch(/Tablet/);
    });
  });

  it("imports a content node without values", () => {
    const source = {
      body: {
        values: {},
        rows: [
          {
            cells: [1],
            columns: [{ values: {}, contents: [{ type: "text" }] }],
            values: {},
          },
        ],
      },
    } as unknown as UnlayerTemplate;
    const { content, report } = convertUnlayerTemplate(source);
    const section = content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    expect(section.children[0][0]).toMatchObject({
      type: "paragraph",
      content: "<p></p>",
    });
    expect(section.children[0][0].visibility).toBeUndefined();
    expect(report.entries.map((entry) => entry.status)).toEqual(["converted"]);
  });
  it("imports a row without values", () => {
    const source = {
      body: {
        values: {},
        rows: [
          {
            cells: [1],
            columns: [{ values: {}, contents: [] }],
          },
        ],
      },
    } as unknown as UnlayerTemplate;
    const { content, report } = convertUnlayerTemplate(source);
    expect(content.blocks).toHaveLength(1);
    expect(content.blocks[0].type).toBe("section");
    expect(content.blocks[0].visibility).toBeUndefined();
    expect(report.entries).toEqual([]);
  });
  it("accepts a CSS string as a typed body font family", () => {
    const source: UnlayerTemplate = {
      body: { values: { fontFamily: "Arial, sans-serif" }, rows: [] },
    };
    expect(convertUnlayerTemplate(source).content.settings.fontFamily).toBe(
      "Arial",
    );
  });

  it("extracts settings from body.values", () => {
    const { content } = convertUnlayerTemplate(template);
    expect(content.settings.width).toBe(640);
    expect(content.settings.backgroundColor).toBe("#ffffff");
    expect(content.settings.fontFamily).toBe("Arial");
  });

  // The hover colour and underline have no Templatical field, so the settings
  // carry exactly the keys below.
  it("maps the preheader, text colour and link style onto the settings", () => {
    const { content } = convertUnlayerTemplate({
      body: {
        values: {
          contentWidth: "600px",
          backgroundColor: "#f3f4f6",
          textColor: "#333333",
          preheaderText: "Introducing Launchpad v2.0",
          linkStyle: {
            body: true,
            linkColor: "#0F766E",
            linkHoverColor: "#115e59",
            linkUnderline: false,
            linkHoverUnderline: true,
          },
        },
        rows: [],
      },
    });

    expect(content.settings).toEqual({
      width: 600,
      backgroundColor: "#f3f4f6",
      textColor: "#333333",
      linkColor: "#0f766e",
      linkUnderline: false,
      fontFamily: "Arial",
      locale: "en",
      preheaderText: "Introducing Launchpad v2.0",
    });
  });

  // An underline is Unlayer's default, the browser's and the SDK's, so a
  // template that does not say keeps it.
  it("omits an empty preheader and link colour, and underlines links when unstated", () => {
    const blank = convertUnlayerTemplate({
      body: {
        values: { preheaderText: "   ", linkStyle: { linkColor: "" } },
        rows: [],
      },
    });
    expect(blank.content.settings).toEqual({
      width: 600,
      backgroundColor: "#ffffff",
      textColor: "#1a1a1a",
      linkUnderline: true,
      fontFamily: "Arial",
      locale: "en",
    });

    const bare = convertUnlayerTemplate({ body: { values: {}, rows: [] } });
    expect(bare.content.settings.linkUnderline).toBe(true);
    expect("linkColor" in bare.content.settings).toBe(false);
    expect("preheaderText" in bare.content.settings).toBe(false);
  });

  // Paragraph spans are measured against the colour the template itself
  // sets, so a paragraph in the fallback colour inside a darker body keeps it.
  it("passes the template text colour down to paragraph colour spans", () => {
    const paragraphs = (textColor?: string) => {
      const { content } = convertUnlayerTemplate({
        body: {
          values: textColor ? { textColor } : {},
          rows: [
            {
              cells: [1],
              columns: [
                {
                  contents: [
                    {
                      type: "text",
                      values: { text: "<p>a</p>", color: "#1a1a1a" },
                    },
                    {
                      type: "text",
                      values: { text: "<p>b</p>", color: "#333333" },
                    },
                  ],
                  values: {},
                },
              ],
              values: {},
            },
          ],
        },
      });
      const section = content.blocks[0];
      if (section.type !== "section") throw new Error("expected a section");
      return section.children[0].map((block) =>
        block.type === "paragraph" ? block.content : block.type,
      );
    };

    expect(paragraphs("#333333")).toEqual([
      '<p><span style="color: #1a1a1a">a</span></p>',
      "<p>b</p>",
    ]);
    expect(paragraphs()).toEqual([
      "<p>a</p>",
      '<p><span style="color: #333333">b</span></p>',
    ]);
  });

  it("imports dividers that draw no line as spacers, and skips one that takes no space", () => {
    const divider = (
      borderTopWidth: string,
      borderTopColor: string,
      containerPadding: string,
    ) => ({
      type: "divider",
      values: {
        border: { borderTopWidth, borderTopStyle: "solid", borderTopColor },
        containerPadding,
        width: "100%",
      },
    });
    const { content, report } = convertUnlayerTemplate({
      body: {
        values: { contentWidth: "600px" },
        rows: [
          {
            cells: [1],
            columns: [
              {
                contents: [
                  divider("0px", "transparent", "15px 0px"),
                  divider("10px", "transparent", "15px 0px"),
                  divider("0px", "transparent", "0px"),
                  divider("0px", "transparent", "-10px 0px"),
                  divider("1px", "#BBBBBB", "10px 0px"),
                ],
                values: {},
              },
            ],
            values: {},
          },
        ],
      },
    });
    const section = content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    expect(
      section.children[0].map((b) =>
        b.type === "spacer"
          ? `spacer ${b.height}`
          : b.type === "divider"
            ? `divider ${b.thickness} ${b.color}`
            : b.type,
      ),
    ).toEqual(["spacer 30", "spacer 40", "divider 1 #bbbbbb"]);
    expect(report.entries.map((e) => e.status)).toEqual([
      "converted",
      "converted",
      "skipped",
      "skipped",
      "converted",
    ]);
    expect(report.entries[2]).toEqual({
      unlayerContentType: "divider",
      templaticalBlockType: null,
      status: "skipped",
      note: "The divider draws no line and takes no space.",
    });
  });

  describe("divider width against its column", () => {
    function dividerWidthIn(
      cells: number[],
      columnIndex: number,
      divider: UnlayerContentValues,
      contentWidth?: string | number,
    ) {
      const { content } = convertUnlayerTemplate({
        body: {
          values:
            contentWidth === undefined
              ? {}
              : { contentWidth: contentWidth as string },
          rows: [
            {
              cells,
              columns: cells.map((_, index) => ({
                contents:
                  index === columnIndex
                    ? [{ type: "divider", values: divider }]
                    : [],
                values: {},
              })),
              values: {},
            },
          ],
        },
      });
      const section = content.blocks[0];
      if (section.type !== "section") throw new Error("expected a section");
      const block = section.children.flat()[0];
      if (block?.type !== "divider") throw new Error("expected a divider");
      return block.width;
    }

    it("imports a px divider as wide as its single column as full", () => {
      expect(dividerWidthIn([1], 0, { width: "600px" }, "600px")).toBe("full");
      expect(dividerWidthIn([1], 0, { width: "599px" }, "600px")).toBe(599);
    });

    // [1, 2] resolves to "1-2": a 200px and a 400px column in a 600px body.
    it("measures a px divider against its own column", () => {
      expect(dividerWidthIn([1, 2], 0, { width: "200px" }, "600px")).toBe(
        "full",
      );
      expect(dividerWidthIn([1, 2], 1, { width: "300px" }, "600px")).toBe(300);
      expect(dividerWidthIn([1, 2], 1, { width: "400px" }, "600px")).toBe(
        "full",
      );
    });

    // A 300px column with 20px either side leaves the line 260px.
    it("measures against the column less the divider's side padding", () => {
      const padding = { containerPadding: "16px 20px" };
      expect(
        dividerWidthIn([1, 1], 1, { ...padding, width: "260px" }, "600px"),
      ).toBe("full");
      expect(
        dividerWidthIn([1, 1], 1, { ...padding, width: "259px" }, "600px"),
      ).toBe(259);
    });

    // 66.67% of 640px is 426.67px; the renderer draws that column 426px wide.
    it("rounds a column's width down, as the renderer does", () => {
      expect(dividerWidthIn([1, 2], 1, { width: "426px" }, "640px")).toBe(
        "full",
      );
    });

    // The body is `settings.width`: a px contentWidth, else 600. Unlayer
    // writes contentWidth as a px string, a percentage, or a bare number.
    it("measures against settings.width whatever contentWidth states", () => {
      expect(dividerWidthIn([1], 0, { width: "600px" })).toBe("full");
      expect(dividerWidthIn([1], 0, { width: "599px" })).toBe(599);
      expect(dividerWidthIn([1], 0, { width: "600px" }, "100%")).toBe("full");
      expect(dividerWidthIn([1], 0, { width: "700px" }, 700)).toBe("full");
      expect(dividerWidthIn([1], 0, { width: "699px" }, 700)).toBe(699);
    });

    it("falls back to a 600px body for a negative contentWidth", () => {
      const { content } = convertUnlayerTemplate({
        body: { values: { contentWidth: "-600px" }, rows: [] },
      });
      expect(content.settings.width).toBe(600);
      expect(dividerWidthIn([1], 0, { width: "600px" }, "-600px")).toBe("full");
    });

    // [7, 3] keeps 70% / 30% as column widths: 420px and 180px of 600px.
    it("measures a divider against a custom-width column", () => {
      expect(dividerWidthIn([7, 3], 0, { width: "420px" }, "600px")).toBe(
        "full",
      );
      expect(dividerWidthIn([7, 3], 0, { width: "419px" }, "600px")).toBe(419);
      expect(dividerWidthIn([7, 3], 1, { width: "180px" }, "600px")).toBe(
        "full",
      );
      expect(dividerWidthIn([7, 3], 1, { width: "179px" }, "600px")).toBe(179);
    });

    // 50px either side leaves a 500px row: a 500px single column, or 350px
    // and 150px for [7, 3].
    it("measures a padded row's column against the row less its padding", () => {
      const { content } = convertUnlayerTemplate({
        body: {
          values: { contentWidth: "600px" },
          rows: [
            {
              cells: [1],
              columns: [
                {
                  contents: ["500px", "499px"].map((width) => ({
                    type: "divider",
                    values: { width },
                  })),
                  values: {},
                },
              ],
              values: { padding: "0px 50px" },
            },
          ],
        },
      });
      const section = content.blocks[0];
      if (section.type !== "section") throw new Error("expected a section");
      expect(
        section.children[0]!.map((block) =>
          block.type === "divider" ? block.width : null,
        ),
      ).toEqual(["full", 499]);
    });

    it("measures a padded custom-width row's columns by their share", () => {
      const { content } = convertUnlayerTemplate({
        body: {
          values: { contentWidth: "600px" },
          rows: [
            {
              cells: [7, 3],
              columns: [
                ["350px", "349px"],
                ["150px", "149px"],
              ].map((widths) => ({
                contents: widths.map((width) => ({
                  type: "divider",
                  values: { width },
                })),
                values: {},
              })),
              values: { padding: "0px 50px" },
            },
          ],
        },
      });
      const section = content.blocks[0];
      if (section.type !== "section") throw new Error("expected a section");
      expect(section.columnWidths).toEqual([70, 30]);
      expect(
        section.children.map((column) =>
          column.map((block) =>
            block.type === "divider" ? block.width : null,
          ),
        ),
      ).toEqual([
        ["full", 349],
        ["full", 149],
      ]);
    });

    // A column past the cells' count has no share, so it takes the body.
    it("measures a column past a custom row's cells against the body", () => {
      const { content } = convertUnlayerTemplate({
        body: {
          values: { contentWidth: "600px" },
          rows: [
            {
              cells: [7, 3],
              columns: [0, 1, 2].map((index) => ({
                contents:
                  index === 2
                    ? [
                        { type: "divider", values: { width: "600px" } },
                        { type: "divider", values: { width: "599px" } },
                      ]
                    : [],
                values: {},
              })),
              values: {},
            },
          ],
        },
      });
      const section = content.blocks[0];
      if (section.type !== "section") throw new Error("expected a section");
      expect(section.columnWidths).toEqual([70, 30]);
      expect(
        section.children[2]?.map((block) =>
          block.type === "divider" ? block.width : null,
        ),
      ).toEqual(["full", 599]);
    });

    // A quarter of 600 is 150, so a 150px line fills its column.
    it("measures a four-column divider against its quarter column", () => {
      expect(dividerWidthIn([1, 1, 1, 1], 0, { width: "150px" }, "600px")).toBe(
        "full",
      );
      expect(dividerWidthIn([1, 1, 1, 1], 0, { width: "149px" }, "600px")).toBe(
        149,
      );
      expect(dividerWidthIn([1, 1, 1, 1], 3, { width: "150px" }, "600px")).toBe(
        "full",
      );
    });

    it("measures a five-column divider against the whole body", () => {
      expect(
        dividerWidthIn([1, 1, 1, 1, 1], 0, { width: "150px" }, "600px"),
      ).toBe(150);
      expect(
        dividerWidthIn([1, 1, 1, 1, 1], 4, { width: "600px" }, "600px"),
      ).toBe("full");
    });

    // The renderer draws a column past the layout's last slot at the whole
    // body width.
    it("measures a column past the layout's slots against the whole body", () => {
      function widthInThirdColumn(width: string) {
        const { content } = convertUnlayerTemplate({
          body: {
            values: { contentWidth: "600px" },
            rows: [
              {
                cells: [1, 1],
                columns: [
                  { contents: [], values: {} },
                  { contents: [], values: {} },
                  {
                    contents: [{ type: "divider", values: { width } }],
                    values: {},
                  },
                ],
                values: {},
              },
            ],
          },
        });
        const section = content.blocks[0];
        if (section.type !== "section") throw new Error("expected a section");
        const divider = section.children[2]?.[0];
        if (divider?.type !== "divider") throw new Error("expected a divider");
        return divider.width;
      }

      expect(widthInThirdColumn("600px")).toBe("full");
      expect(widthInThirdColumn("599px")).toBe(599);
    });
  });

  it("emits a section for every row including single-column rows", () => {
    const { content } = convertUnlayerTemplate(template);
    expect(elementIdIssues(content)).toEqual([]);
    const blocks = content.blocks;

    expect(blocks).toHaveLength(5);

    expect(blocks[0].type).toBe("section");
    if (blocks[0].type === "section") {
      expect(blocks[0].columns).toBe("1");
      expect(blocks[0].children[0]).toHaveLength(2);
      expect(blocks[0].children[0][0].type).toBe("title");
      expect(blocks[0].children[0][1].type).toBe("paragraph");
    }

    expect(blocks[1].type).toBe("section");
    if (blocks[1].type === "section") {
      expect(blocks[1].columns).toBe("2");
      expect(blocks[1].children).toHaveLength(2);
      expect(blocks[1].children[0][0].type).toBe("image");
      expect(blocks[1].children[1][0].type).toBe("button");
      expect(blocks[1].styles?.backgroundColor).toBeUndefined();
      expect(blocks[1].wrapper).toEqual({
        backgroundColor: "#fafafa",
        fullWidth: true,
      });
    }

    expect(blocks[2].type).toBe("section");
    if (blocks[2].type === "section") {
      expect(blocks[2].columns).toBe("2-1");
    }

    expect(blocks[3].type).toBe("section");
    if (blocks[3].type === "section") {
      expect(blocks[3].columns).toBe("1");
      const inner = blocks[3].children[0];
      expect(inner.map((block) => block.type)).toEqual([
        "menu",
        "social",
        "video",
        "html",
        "html",
      ]);
      const html = inner.filter((block) => block.type === "html");
      expect(html[0].type === "html" && html[0].content).toContain("timer");
      expect(html[1].type === "html" && html[1].content).toContain(
        "custom-tool",
      );
      expect(
        inner.some(
          (block) => block.type === "html" && block.content.includes("form"),
        ),
      ).toBe(false);
    }

    expect(blocks[4].type).toBe("section");
    if (blocks[4].type === "section") {
      expect(blocks[4].columns).toBe("4");
      expect(blocks[4].children).toHaveLength(4);
    }
  });

  it("keeps the example's four equal columns", () => {
    const { content, report } = convertUnlayerTemplate(template);
    const section = content.blocks[4];
    expect(section.type).toBe("section");
    if (section.type === "section") expect(section.columns).toBe("4");
    expect(
      report.warnings.some((w) => w.includes("flattened to a single column")),
    ).toBe(false);
  });

  it("reports correct status counts", () => {
    const { report } = convertUnlayerTemplate(template);
    const summary = report.summary;

    expect(summary.total).toBeGreaterThan(0);
    expect(summary.skipped).toBe(1); // form
    expect(summary.htmlFallback).toBe(2); // timer + custom-tool
    expect(summary.approximated).toBe(1); // menu
    expect(summary.converted).toBeGreaterThanOrEqual(7);
  });

  it("marks form as skipped with null block type", () => {
    const { report } = convertUnlayerTemplate(template);
    const formEntry = report.entries.find(
      (e) => e.unlayerContentType === "form",
    );
    expect(formEntry).toBeDefined();
    expect(formEntry?.status).toBe("skipped");
    expect(formEntry?.templaticalBlockType).toBeNull();
    expect(formEntry?.note).toBe(
      "Unlayer forms have no Templatical equivalent and are skipped. Most email clients block form submission anyway.",
    );
  });

  it("keeps text on both sides of a skipped form in one column", () => {
    const { content, report } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1],
            values: {},
            columns: [
              {
                values: {},
                contents: [
                  { type: "text", values: { text: "<p>Before</p>" } },
                  { type: "form", values: {} },
                  { type: "text", values: { text: "<p>After</p>" } },
                ],
              },
            ],
          },
        ],
      },
    });
    const section = content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    expect(section.children[0]).toMatchObject([
      { type: "paragraph", content: "<p>Before</p>" },
      { type: "paragraph", content: "<p>After</p>" },
    ]);
    expect(
      report.entries.map((entry) => [entry.unlayerContentType, entry.status]),
    ).toEqual([
      ["text", "converted"],
      ["form", "skipped"],
      ["text", "converted"],
    ]);
    expect(report.summary).toEqual({
      total: 3,
      converted: 2,
      approximated: 0,
      htmlFallback: 0,
      skipped: 1,
    });
  });

  it("marks timer as html-fallback", () => {
    const { report } = convertUnlayerTemplate(template);
    const timerEntry = report.entries.find(
      (e) => e.unlayerContentType === "timer",
    );
    expect(timerEntry?.status).toBe("html-fallback");
    expect(timerEntry?.templaticalBlockType).toBe("html");
  });

  it("resolves [1,2] cells to '1-2' layout", () => {
    const { content } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1, 2],
            columns: [
              { contents: [], values: {} },
              { contents: [], values: {} },
            ],
            values: {},
          },
        ],
      },
    });
    const section = content.blocks[0];
    expect(section.type).toBe("section");
    if (section.type === "section") {
      expect(section.columns).toBe("1-2");
    }
  });

  it("resolves [1,1,1] cells to '3' layout", () => {
    const { content } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1, 1, 1],
            columns: [
              { contents: [], values: {} },
              { contents: [], values: {} },
              { contents: [], values: {} },
            ],
            values: {},
          },
        ],
      },
    });
    const section = content.blocks[0];
    expect(section.type).toBe("section");
    if (section.type === "section") {
      expect(section.columns).toBe("3");
    }
  });

  it("wraps single-column rows in a section preserving row backgroundColor", () => {
    const { content } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1],
            columns: [
              {
                contents: [{ type: "text", values: { text: "<p>hi</p>" } }],
                values: {},
              },
            ],
            values: { backgroundColor: "#abcdef" },
          },
        ],
      },
    });

    expect(content.blocks).toHaveLength(1);
    const section = content.blocks[0];
    expect(section.type).toBe("section");
    if (section.type === "section") {
      expect(section.columns).toBe("1");
      expect(section.styles?.backgroundColor).toBeUndefined();
      expect(section.wrapper).toEqual({
        backgroundColor: "#abcdef",
        fullWidth: true,
      });
      expect(section.children[0]).toHaveLength(1);
      expect(section.children[0][0].type).toBe("paragraph");
    }
  });

  it("propagates row padding shorthand to section padding", () => {
    const { content } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1, 1],
            columns: [
              { contents: [], values: {} },
              { contents: [], values: {} },
            ],
            values: { padding: "10px 20px" },
          },
        ],
      },
    });

    const section = content.blocks[0];
    expect(section.type).toBe("section");
    if (section.type === "section") {
      expect(section.styles?.padding).toEqual({
        top: 10,
        right: 20,
        bottom: 10,
        left: 20,
      });
    }
  });

  // `columnsBackgroundColor` fills the content width, which is the area a
  // section paints; `backgroundColor` is the band outside it.
  it("paints the section with the row's columnsBackgroundColor", () => {
    const { content, report } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1, 1],
            columns: [
              { contents: [], values: {} },
              { contents: [], values: {} },
            ],
            values: { columnsBackgroundColor: "#123456" },
          },
        ],
      },
    });

    const section = content.blocks[0];
    expect(section.type).toBe("section");
    if (section.type === "section") {
      expect(section.styles?.backgroundColor).toBe("#123456");
      expect(section.wrapper).toBeUndefined();
    }
    expect(report.warnings).toEqual([]);
  });

  function convertRow(values: UnlayerRow["values"]) {
    const { content, report } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1],
            columns: [{ contents: [], values: {} }],
            values,
          },
        ],
      },
    });
    const section = content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    return { section, warnings: report.warnings };
  }

  describe("row backgrounds", () => {
    it("keeps the content colour on the section and the row colour on a full-width wrapper", () => {
      const { section, warnings } = convertRow({
        backgroundColor: "#1d1d1f",
        columnsBackgroundColor: "#000000",
      });
      expect(section.styles.backgroundColor).toBe("#000000");
      expect(section.wrapper).toEqual({
        backgroundColor: "#1d1d1f",
        fullWidth: true,
      });
      expect(warnings).toEqual([]);
    });

    it("does not warn when both backgrounds are the same colour", () => {
      const { section, warnings } = convertRow({
        backgroundColor: "#FFF",
        columnsBackgroundColor: "#ffffff",
      });
      expect(section.styles.backgroundColor).toBe("#ffffff");
      expect(section.wrapper).toEqual({
        backgroundColor: "#ffffff",
        fullWidth: true,
      });
      expect(warnings).toEqual([]);
    });

    it("leaves the section unset when only the row background is set", () => {
      const empty = convertRow({
        backgroundColor: "#abcdef",
        columnsBackgroundColor: "",
      });
      expect(empty.section.styles.backgroundColor).toBeUndefined();
      expect(empty.section.wrapper).toEqual({
        backgroundColor: "#abcdef",
        fullWidth: true,
      });
      const transparent = convertRow({
        backgroundColor: "#abcdef",
        columnsBackgroundColor: "transparent",
      });
      expect(transparent.section.styles.backgroundColor).toBeUndefined();
      expect(transparent.section.wrapper).toEqual({
        backgroundColor: "#abcdef",
        fullWidth: true,
      });
      expect(transparent.warnings).toEqual([]);
    });
  });

  describe("row background images", () => {
    it("maps a content-width image exactly", () => {
      const { section, warnings } = convertRow({
        backgroundImage: {
          url: "https://cdn.test/hero.jpg",
          fullWidth: false,
          repeat: "no-repeat",
          size: "cover",
          position: "top-center",
        },
      });
      expect(section.backgroundImage).toEqual({
        url: "https://cdn.test/hero.jpg",
        size: "cover",
        position: { x: "center", y: "top" },
        repeat: false,
      });
      expect(section.wrapper).toBeUndefined();
      expect(warnings).toEqual([]);
    });

    it("puts a full-width band image on the wrapper and leaves the section unset", () => {
      const { section, warnings } = convertRow({
        backgroundColor: "#1d1d1f",
        columnsBackgroundColor: "",
        backgroundImage: {
          url: "https://cdn.test/band.jpg",
          fullWidth: true,
          size: "cover",
          position: "center",
        },
      });
      expect(section.backgroundImage).toBeUndefined();
      expect(section.styles.backgroundColor).toBeUndefined();
      expect(section.wrapper).toEqual({
        backgroundColor: "#1d1d1f",
        backgroundImage: {
          url: "https://cdn.test/band.jpg",
          size: "cover",
          position: { x: "center", y: "center" },
          repeat: false,
        },
        fullWidth: true,
      });
      expect(warnings).toEqual([]);
    });

    it("keeps a full-width band image on the wrapper behind a painted content area", () => {
      const { section, warnings } = convertRow({
        columnsBackgroundColor: "#ffffff",
        backgroundImage: { url: "https://cdn.test/band.jpg", fullWidth: true },
      });
      expect(section.backgroundImage).toBeUndefined();
      expect(section.styles.backgroundColor).toBe("#ffffff");
      expect(section.wrapper?.fullWidth).toBe(true);
      expect(section.wrapper?.backgroundImage?.url).toBe(
        "https://cdn.test/band.jpg",
      );
      expect(warnings).toEqual([]);
    });

    it("drops a band colour that would cover a content-width image", () => {
      const { section, warnings } = convertRow({
        backgroundColor: "#1d1d1f",
        backgroundImage: {
          url: "https://cdn.test/hero.jpg",
          fullWidth: false,
        },
      });
      expect(section.backgroundImage?.url).toBe("https://cdn.test/hero.jpg");
      expect(section.wrapper).toBeUndefined();
      expect(warnings).toEqual([
        "Row background #1d1d1f was dropped: Outlook desktop paints a wrapper colour over the section's background image.",
      ]);
    });

    it("reports a value with no exact keyword in warnings", () => {
      const { warnings } = convertRow({
        backgroundImage: { url: "u", fullWidth: false, repeat: "repeat-y" },
      });
      expect(warnings).toEqual([
        'Row backgroundImage.repeat "repeat-y" has no exact Templatical equivalent; imported as "repeat".',
      ]);
    });
  });

  it("drops the email's background image with a warning", () => {
    const { report } = convertUnlayerTemplate({
      body: {
        values: {
          backgroundImage: {
            url: "https://cdn.test/page.jpg",
            fullWidth: true,
          },
        },
        rows: [],
      },
    });
    expect(report.warnings).toContain(
      'The email background image "https://cdn.test/page.jpg" was dropped; Templatical has no email-level background image.',
    );
  });

  it("keeps four equal columns and their content in four slots", () => {
    const { content } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1, 1, 1, 1],
            columns: [
              {
                contents: [{ type: "text", values: { text: "<p>a</p>" } }],
                values: {},
              },
              {
                contents: [{ type: "text", values: { text: "<p>b</p>" } }],
                values: {},
              },
              { contents: [], values: {} },
              { contents: [], values: {} },
            ],
            values: { backgroundColor: "#eeeeee" },
          },
        ],
      },
    });

    expect(content.blocks).toHaveLength(1);
    const section = content.blocks[0];
    expect(section.type).toBe("section");
    if (section.type === "section") {
      expect(section.columns).toBe("4");
      expect(section.styles?.backgroundColor).toBeUndefined();
      expect(section.wrapper).toEqual({
        backgroundColor: "#eeeeee",
        fullWidth: true,
      });
      expect(section.children).toHaveLength(4);
      expect(section.children[0]).toHaveLength(1);
      expect(section.children[1]).toHaveLength(1);
      expect(section.children[2]).toEqual([]);
      expect(section.children[3]).toEqual([]);
    }
  });

  describe("cell ratios with no preset", () => {
    function sectionFor(cells: number[], columnCount = cells.length) {
      const { content, report } = convertUnlayerTemplate({
        body: {
          values: {},
          rows: [
            {
              cells,
              columns: Array.from({ length: columnCount }, () => ({
                contents: [],
                values: {},
              })),
              values: {},
            },
          ],
        },
      });
      const section = content.blocks[0];
      if (section.type !== "section") throw new Error("expected a section");
      return {
        columns: section.columns,
        columnWidths: section.columnWidths,
        warnings: report.warnings,
      };
    }

    it("keeps an unequal four-cell ratio as column widths on layout 4", () => {
      expect(sectionFor([6, 2, 2, 2])).toEqual({
        columns: "4",
        columnWidths: [50, 16.67, 16.67, 16.66],
        warnings: [],
      });
    });

    it("keeps a 70/30 row as column widths instead of snapping to 2-1", () => {
      expect(sectionFor([7, 3])).toEqual({
        columns: "2",
        columnWidths: [70, 30],
        warnings: [],
      });
    });

    it("keeps a near 25/50/25 row's own shares", () => {
      expect(sectionFor([2, 5, 2])).toEqual({
        columns: "3",
        columnWidths: [22.22, 55.56, 22.22],
        warnings: [],
      });
    });

    it("reads proportional cells as the preset, with no column widths", () => {
      expect(sectionFor([2, 4])).toEqual({
        columns: "1-2",
        columnWidths: undefined,
        warnings: [],
      });
      expect(sectionFor([3, 3, 3])).toEqual({
        columns: "3",
        columnWidths: undefined,
        warnings: [],
      });
      expect(sectionFor([2, 4, 2])).toEqual({
        columns: "1-2-1",
        columnWidths: undefined,
        warnings: [],
      });
    });

    it("keeps the even split and warns when a cell is not above 0", () => {
      expect(sectionFor([1, 0])).toEqual({
        columns: "2",
        columnWidths: undefined,
        warnings: [
          "Row with 2 columns at ratio 1:0 was kept as an even split. A cell that is not above 0 cannot be stored as column widths.",
        ],
      });
      expect(sectionFor([-1, 2, 1])).toEqual({
        columns: "3",
        columnWidths: undefined,
        warnings: [
          "Row with 3 columns at ratio -1:2:1 was kept as an even split. A cell that is not above 0 cannot be stored as column widths.",
        ],
      });
    });

    it("keeps the even split silently when the cells total 0", () => {
      expect(sectionFor([0, 0])).toEqual({
        columns: "2",
        columnWidths: undefined,
        warnings: [],
      });
    });
  });

  it("flattens a five-column row and names the four-column limit", () => {
    const { content, report } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1, 1, 1, 1, 1],
            columns: [1, 2, 3, 4, 5].map((n) => ({
              contents: [{ type: "text", values: { text: `<p>${n}</p>` } }],
              values: {},
            })),
            values: { backgroundColor: "#eeeeee" },
          },
        ],
      },
    });
    const section = content.blocks[0];
    expect(section.type).toBe("section");
    if (section.type === "section") {
      expect(section.columns).toBe("1");
      expect(section.children).toHaveLength(1);
      expect(section.children[0]).toHaveLength(5);
    }
    expect(report.warnings).toContain(
      "Row with 5 columns was flattened to a single column. Unlayer supports arbitrary columns, but Templatical supports up to four columns.",
    );
  });

  it("maps 25/75, 75/25 and 25/50/25 onto the new layouts", () => {
    const layoutFor = (cells: number[]) => {
      const { content, report } = convertUnlayerTemplate({
        body: {
          values: {},
          rows: [
            {
              cells,
              columns: cells.map(() => ({ contents: [], values: {} })),
              values: {},
            },
          ],
        },
      });
      const section = content.blocks[0];
      if (section.type !== "section") throw new Error("expected a section");
      return { columns: section.columns, warnings: report.warnings };
    };

    expect(layoutFor([1, 3])).toEqual({ columns: "1-3", warnings: [] });
    expect(layoutFor([3, 1])).toEqual({ columns: "3-1", warnings: [] });
    expect(layoutFor([1, 2, 1])).toEqual({ columns: "1-2-1", warnings: [] });
    expect(layoutFor([1, 1, 1, 1])).toEqual({ columns: "4", warnings: [] });
  });

  it("imports a custom-width row with percentage and full-width buttons", () => {
    const button = (size: UnlayerContentValues["size"]) => ({
      type: "button",
      values: { text: "Shop", size },
    });
    const { content, report } = convertUnlayerTemplate({
      body: {
        values: { contentWidth: "600px" },
        rows: [
          {
            cells: [7, 3],
            columns: [
              {
                contents: [button({ autoWidth: false, width: "40%" })],
                values: {},
              },
              {
                contents: [
                  button({ autoWidth: false, width: "100%" }),
                  button({ autoWidth: false, width: "120%" }),
                ],
                values: {},
              },
            ],
            values: {},
          },
        ],
      },
    });
    const section = content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    expect(section.columns).toBe("2");
    expect(section.columnWidths).toEqual([70, 30]);
    expect(
      section.children.map((column) =>
        column.map((block) => (block.type === "button" ? block.width : null)),
      ),
    ).toEqual([["40%"], ["full", "full"]]);
    expect(report.entries).toEqual([
      {
        unlayerContentType: "button",
        templaticalBlockType: "button",
        status: "converted",
      },
      {
        unlayerContentType: "button",
        templaticalBlockType: "button",
        status: "converted",
      },
      {
        unlayerContentType: "button",
        templaticalBlockType: "button",
        status: "approximated",
        note: "Button width 120% was clamped to 100%.",
      },
    ]);
    expect(report.warnings).toEqual([]);
  });

  it("imports a button's line height and notes one it cannot read", () => {
    const { content, report } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1],
            columns: [
              {
                contents: [
                  {
                    type: "button",
                    values: {
                      text: "Tall",
                      fontSize: "20px",
                      lineHeight: "40px",
                    },
                  },
                  {
                    type: "button",
                    values: {
                      text: "Odd",
                      lineHeight: "auto",
                      size: { autoWidth: false, width: "150%" },
                    },
                  },
                ],
                values: {},
              },
            ],
            values: {},
          },
        ],
      },
    });
    const section = content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    expect(
      section.children[0]!.map((block) =>
        block.type === "button" ? [block.lineHeight, block.width] : null,
      ),
    ).toEqual([
      [2, undefined],
      [undefined, "full"],
    ]);
    expect(report.entries).toEqual([
      {
        unlayerContentType: "button",
        templaticalBlockType: "button",
        status: "converted",
      },
      {
        unlayerContentType: "button",
        templaticalBlockType: "button",
        status: "approximated",
        note: 'Button width 150% was clamped to 100%. Button line-height "auto" could not be read; imported at 1.2.',
      },
    ]);
  });

  it("puts each of a custom-width row's columns in its own slot", () => {
    const { content } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [2, 5, 2],
            columns: ["a", "b", "c"].map((label) => ({
              contents: [{ type: "text", values: { text: `<p>${label}</p>` } }],
              values: {},
            })),
            values: {},
          },
        ],
      },
    });
    const section = content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    expect(section.columns).toBe("3");
    expect(section.columnWidths).toEqual([22.22, 55.56, 22.22]);
    expect(
      section.children.map((column) =>
        column.map((block) =>
          block.type === "paragraph" ? block.content : "",
        ),
      ),
    ).toEqual([["<p>a</p>"], ["<p>b</p>"], ["<p>c</p>"]]);
  });

  it("emits a visible placeholder for unsupported block fallbacks", () => {
    const { content } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1],
            columns: [
              {
                contents: [{ type: "timer", values: {} }],
                values: {},
              },
            ],
            values: {},
          },
        ],
      },
    });

    const section = content.blocks[0];
    expect(section.type).toBe("section");
    if (section.type === "section") {
      const fallback = section.children[0][0];
      expect(fallback.type).toBe("html");
      if (fallback.type === "html") {
        expect(fallback.content).not.toMatch(/^<!--[\s\S]*-->$/);
        expect(fallback.content).toMatch(/timer/i);
      }
    }
  });

  it("imports headers and footers as wrapping rows with warnings", () => {
    const { content, report } = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          {
            cells: [1],
            columns: [
              {
                contents: [{ type: "text", values: { text: "<p>middle</p>" } }],
                values: {},
              },
            ],
            values: {},
          },
        ],
        headers: [
          {
            cells: [1],
            columns: [
              {
                contents: [{ type: "text", values: { text: "<p>head</p>" } }],
                values: {},
              },
            ],
            values: {},
          },
        ],
        footers: [
          {
            cells: [1],
            columns: [
              {
                contents: [{ type: "text", values: { text: "<p>foot</p>" } }],
                values: {},
              },
            ],
            values: {},
          },
        ],
      },
    });

    expect(content.blocks).toHaveLength(3);
    expect(report.warnings.some((w) => w.includes("header"))).toBe(true);
    expect(report.warnings.some((w) => w.includes("footer"))).toBe(true);
  });
});

describe("partly transparent colours", () => {
  function convertRow(values: UnlayerRow["values"]) {
    const { content } = convertUnlayerTemplate({
      body: {
        values: { backgroundColor: "rgba(0, 0, 0, 0.5)" },
        rows: [{ cells: [1], columns: [{ contents: [], values: {} }], values }],
      },
    });
    const section = content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    return { settings: content.settings, section };
  }

  it("keeps an rgba() alpha between 0 and 1 on the body, section and band", () => {
    const { settings, section } = convertRow({
      columnsBackgroundColor: "rgba(10, 20, 30, 0.25)",
      backgroundColor: "rgba(1, 2, 3, 0.3)",
    });
    expect(settings.backgroundColor).toBe("rgba(0, 0, 0, 0.5)");
    expect(section.styles.backgroundColor).toBe("rgba(10, 20, 30, 0.25)");
    expect(section.wrapper?.backgroundColor).toBe("rgba(1, 2, 3, 0.3)");
  });

  it("drops a band with an rgba() alpha of 0", () => {
    const { section } = convertRow({
      columnsBackgroundColor: "rgba(10, 20, 30, 1)",
      backgroundColor: "rgba(1, 2, 3, 0)",
    });
    expect(section.styles.backgroundColor).toBe("#0a141e");
    expect(section.wrapper).toBeUndefined();
  });
});

it("codes invalid import-unlayer source input", () => {
  let refusal: unknown;
  try {
    convertUnlayerTemplate({} as never);
  } catch (error) {
    refusal = error;
  }
  expect(refusal).toBeInstanceOf(SdkError);
  expect(refusal).toMatchObject({ code: "invalid_source" });
});
