import { describe, expect, it } from "vitest";
import { renderToMjml } from "@templatical/renderer";
import {
  CURRENT_SCHEMA_VERSION,
  createButtonBlock,
  createDividerBlock,
  createImageBlock,
  createMenuBlock,
  createParagraphBlock,
  createSectionBlock,
  createSocialIconsBlock,
  createSpacerBlock,
  createTableBlock,
  createTitleBlock,
  generateId,
} from "@templatical/types";
import { uniformBorder } from "@templatical/types/internal";
import type {
  Block,
  MenuBlock,
  ParagraphBlock,
  SectionBlock,
  TableBlock,
  TemplateContent,
  TemplateSettings,
  TitleBlock,
} from "@templatical/types";
import { readForeignCssClasses } from "../attribute-resolver";
import { convertMjmlTemplate } from "../converter";

/**
 * One of every round-trippable block type, across all five column layouts,
 * plus a wrapper, a grouped section, a single-viewport visibility, a display
 * condition on a top-level section, a display condition on a block nested
 * inside a section column, a paragraph carrying a hard `<br>` line break, a
 * button at each width (fit to content, full and px), and per-corner radii and
 * borders on a button, an image, a section and a wrapper, and a section
 * background image, a hero section and a wrapper background image.
 *
 * Excluded on purpose (§12): `countdown` (renders as an image or a marker),
 * `custom` (needs a consumer registry), `html` (indistinguishable from
 * paragraph in the output, §10), `video` (indistinguishable from a linked
 * image, §8.4c), any block hidden on all viewports (renders as ""), and any
 * image with an empty src (renders as nothing).
 */
function buildFixtureTemplate(): TemplateContent {
  const col = (blocks: Block[]) => blocks;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    blocks: [
      createSectionBlock({
        columns: "1",
        children: [
          col([
            createTitleBlock({
              content: "Welcome",
              level: 1,
              textAlign: "center",
            }),
            createParagraphBlock({
              content: "<p>Hello <strong>there</strong>.</p>",
            }),
            // Amendment 1: a hard break between two runs of text, pinning the
            // parser-mode fix (converter.ts's `xmlMode: false`) end to end —
            // a bare <br> must stay a void element rather than swallowing
            // "Line two" as its child.
            createParagraphBlock({
              content: "<p>Line one<br>Line two</p>",
            }),
          ]),
        ],
        wrapper: {
          backgroundColor: "#ffffff",
          padding: { top: 24, right: 24, bottom: 24, left: 24 },
          borderRadius: 12,
        },
      }),
      createSectionBlock({
        columns: "2",
        children: [
          col([
            createImageBlock({
              src: "https://cdn.test/a.png",
              alt: "A",
              width: "full",
            }),
            createImageBlock({
              src: "https://cdn.test/b.png",
              alt: "B",
              width: 120,
              borderRadius: {
                topLeft: 8,
                topRight: 8,
                bottomRight: 0,
                bottomLeft: 0,
              },
              border: uniformBorder({
                width: 1,
                style: "solid",
                color: "#cccccc",
              }),
            }),
          ]),
          col([
            createButtonBlock({
              text: "Buy",
              url: "https://x.test",
              openInNewTab: true,
            }),
            createButtonBlock({
              text: "Wide",
              url: "https://x.test",
              width: "full",
            }),
            createButtonBlock({
              text: "Fixed",
              url: "https://x.test",
              width: 240,
            }),
            createButtonBlock({
              text: "Framed",
              url: "https://x.test",
              fontFamily: "Georgia",
              borderRadius: {
                topLeft: 12,
                topRight: 0,
                bottomRight: 12,
                bottomLeft: 0,
              },
              // Only top and bottom drawn; the others are what the editor's
              // border control holds for a side with no width.
              border: {
                top: { width: 2, style: "dashed", color: "#00aa00" },
                right: { width: 0, style: "solid", color: "#000000" },
                bottom: { width: 3, style: "dotted", color: "#0000ff" },
                left: { width: 0, style: "solid", color: "#000000" },
              },
            }),
          ]),
        ],
      }),
      createSectionBlock({
        columns: "3",
        backgroundImage: {
          url: "https://cdn.test/hero.jpg",
          size: "cover",
          position: { x: "center", y: "top" },
          repeat: false,
        },
        children: [
          col([createSpacerBlock({ height: 12 })]),
          col([
            createDividerBlock({
              thickness: 2,
              lineStyle: "dashed",
              color: "#cccccc",
            }),
            createDividerBlock({ width: "50%" }),
            // Under the 160px its line can span (a 200px column less 20px of
            // padding each side), so it stays px.
            createDividerBlock({ width: 150 }),
          ]),
          col([
            createSocialIconsBlock({
              icons: [
                {
                  id: generateId(),
                  platform: "facebook",
                  url: "https://fb.test/a",
                },
                // A custom icon renders as its own `src` with no `name`, and
                // must come back as a custom icon in its place in the row.
                {
                  id: generateId(),
                  platform: "custom",
                  url: "https://artsy.test/a",
                  imageUrl: "https://cdn.test/icons/artsy.png",
                  alt: "Artsy",
                },
                // Custom artwork whose alt names a built-in network still
                // comes back as custom: alt only names a platform without a src.
                {
                  id: generateId(),
                  platform: "custom",
                  url: "https://fb.test/gold",
                  imageUrl: "https://cdn.test/icons/fb-gold.png",
                  alt: "Facebook",
                },
                // Custom artwork whose file is named after a network: the
                // renderer's marker keeps it custom on the way back.
                {
                  id: generateId(),
                  platform: "custom",
                  url: "https://xing.test/own",
                  imageUrl: "https://cdn.test/uploads/xing.png",
                  alt: "Xing",
                },
                {
                  id: generateId(),
                  platform: "instagram",
                  url: "https://ig.test/a",
                },
              ],
              iconStyle: "circle",
              iconTone: "dark",
              iconSize: "medium",
              spacing: 14,
            }),
          ]),
        ],
      }),
      createSectionBlock({
        columns: "1",
        children: [
          col([createParagraphBlock({ content: "<p>Hero copy</p>" })]),
        ],
        // A box-sized image: the renderer writes background-width as the box
        // width and the height at that width, so only this size reads back
        // equal. Any size with the same ratio renders the same hero.
        backgroundImage: {
          url: "https://cdn.test/hero-banner.jpg",
          size: "cover",
          position: { x: "center", y: "top" },
          repeat: false,
          naturalWidth: 600,
          naturalHeight: 400,
        },
        hero: { height: "image", verticalAlign: "middle" },
        styles: {
          padding: { top: 48, right: 24, bottom: 48, left: 24 },
          backgroundColor: "#0f172a",
        },
      }),
      createSectionBlock({
        columns: "1-2",
        borderRadius: {
          topLeft: 16,
          topRight: 16,
          bottomRight: 0,
          bottomLeft: 0,
        },
        border: uniformBorder({ width: 1, style: "solid", color: "#dddddd" }),
        children: [
          col([
            createMenuBlock({
              items: [
                {
                  id: generateId(),
                  text: "Home",
                  url: "/",
                  openInNewTab: false,
                  bold: false,
                  underline: false,
                },
                {
                  id: generateId(),
                  text: "Shop",
                  url: "/shop",
                  openInNewTab: true,
                  bold: false,
                  underline: false,
                },
              ],
            }),
          ]),
          col([
            createTableBlock({
              rows: [
                {
                  id: generateId(),
                  cells: [
                    { id: generateId(), content: "Item" },
                    { id: generateId(), content: "Qty" },
                  ],
                },
                {
                  id: generateId(),
                  cells: [
                    { id: generateId(), content: "Mug" },
                    { id: generateId(), content: "2" },
                  ],
                },
                {
                  id: generateId(),
                  cells: [{ id: generateId(), content: "Total", colSpan: 2 }],
                },
              ],
              hasHeaderRow: true,
            }),
          ]),
        ],
      }),
      createSectionBlock({
        columns: "2-1",
        stackOnMobile: false,
        wrapper: {
          padding: { top: 8, right: 8, bottom: 8, left: 8 },
          borderRadius: {
            topLeft: 0,
            topRight: 20,
            bottomRight: 0,
            bottomLeft: 20,
          },
          backgroundImage: {
            url: "https://cdn.test/band.png",
            size: "auto",
            position: { x: "left", y: "bottom" },
            repeat: true,
          },
        },
        children: [
          col([
            createParagraphBlock({
              content: "<p>Left</p>",
              visibility: { desktop: true, mobile: false },
            }),
          ]),
          col([
            createParagraphBlock({
              content: "<p>Right</p>",
              // A column-nested condition, not just the section-level one
              // below: the renderer wraps a conditional column child in the
              // same bracketing mj-raw guards as a top-level block
              // (renderer/src/renderers/section.ts), and recovering it needs
              // the same fold inside `convertColumnChildren` as `walkBody`
              // uses at top level (§8.5).
              displayCondition: {
                label: "{% if member %}",
                before: "{% if member %}",
                after: "{% endif %}",
              },
            }),
          ]),
        ],
      }),
      createSectionBlock({
        columns: "1",
        displayCondition: {
          label: "{% if pro %}",
          before: "{% if pro %}",
          after: "{% endif %}",
        },
        children: [col([createParagraphBlock({ content: "<p>Pro only</p>" })])],
      }),
    ],
    settings: {
      width: 600,
      backgroundColor: "#f4f4f4",
      textColor: "#222222",
      linkColor: "#0055ff",
      linkUnderline: false,
      fontFamily: "Inter",
      preheaderText: "Round trip",
      locale: "en",
    },
  };
}

/**
 * Strip everything the MJML output cannot carry, so the comparison is about
 * structure and values rather than identity.
 *
 * - every `id` (block, table row, table cell, social icon, menu item): absent
 *   from the output, so a re-import always mints fresh ones
 * - `displayCondition.label`: editor metadata, reconstructed rather than
 *   recovered (§8.5) — `before`/`after` are asserted separately, so dropping
 *   the label here cannot hide a lost condition
 */
function normalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(
      value as Record<string, unknown>,
    )) {
      if (key === "id") continue;
      if (key === "displayCondition" && inner && typeof inner === "object") {
        const { label: _label, ...rest } = inner as Record<string, unknown>;
        out[key] = normalize(rest);
        continue;
      }
      out[key] = normalize(inner);
    }
    return out;
  }
  return value;
}

describe("round trip: renderToMjml -> convertMjmlTemplate", () => {
  it("imports stacking two- and three-column sections without treating width classes as foreign", async () => {
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      settings: { ...buildFixtureTemplate().settings, width: 600 },
      blocks: [
        createSectionBlock({
          columns: "2",
          children: [
            [createParagraphBlock({ content: "<p>First</p>" })],
            [createParagraphBlock({ content: "<p>Second</p>" })],
          ],
        }),
        createSectionBlock({
          columns: "3",
          children: [
            [createParagraphBlock({ content: "<p>Third</p>" })],
            [createParagraphBlock({ content: "<p>Fourth</p>" })],
            [createParagraphBlock({ content: "<p>Fifth</p>" })],
          ],
        }),
      ],
    };

    const mjml = await renderToMjml(original);
    expect(mjml.match(/<mj-column[^>]*css-class="tpl-col-280"/g)).toHaveLength(
      2,
    );
    expect(mjml.match(/<mj-column[^>]*css-class="tpl-col-186"/g)).toHaveLength(
      3,
    );

    const { content, report } = convertMjmlTemplate(mjml);
    expect(content.blocks.map((block) => block.type)).toEqual([
      "section",
      "section",
    ]);
    expect(
      report.warnings.filter((warning) =>
        warning.includes("Dropped CSS class"),
      ),
    ).toEqual([]);
    expect(report.entries.every((entry) => entry.status === "converted")).toBe(
      true,
    );
    expect(report.summary.total).toBe(7);
    expect(report.summary.converted).toBe(report.summary.total);
  });

  it("keeps malformed column width classes foreign", () => {
    expect(
      readForeignCssClasses(
        { "css-class": "tpl-col-12 tpl-col-12a tpl-col-x promo" },
        "mj-column",
      ),
    ).toEqual(["tpl-col-12a", "tpl-col-x", "promo"]);
  });

  it("exempts column width classes only on mj-column", () => {
    const attrs = { "css-class": "tpl-col-12" };
    expect(readForeignCssClasses(attrs, "mj-column")).toEqual([]);
    expect(readForeignCssClasses(attrs, "mj-spacer")).toEqual(["tpl-col-12"]);
    expect(readForeignCssClasses(attrs)).toEqual(["tpl-col-12"]);
  });

  it("imports a menu rendered without an Outlook value as a menu", async () => {
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      settings: buildFixtureTemplate().settings,
      blocks: [
        createSectionBlock({
          columns: "1",
          children: [
            [
              createMenuBlock({
                fontSize: 0,
                items: [
                  {
                    id: "home",
                    text: "Home",
                    url: "/",
                    openInNewTab: false,
                    bold: false,
                    underline: false,
                  },
                ],
              }),
            ],
          ],
        }),
      ],
    };
    const mjml = await renderToMjml(original);
    const { content, report } = convertMjmlTemplate(mjml);
    const section = content.blocks[0] as SectionBlock;
    const menu = section.children[0][0] as MenuBlock;

    expect(menu.type).toBe("menu");
    expect(menu.items.map(({ text, url }) => [text, url])).toEqual([
      ["Home", "/"],
    ]);
    expect(
      report.entries.find(({ sourceType }) => sourceType === "mj-text")?.status,
    ).toBe("converted");
  });

  it("imports a menu with the classic Outlook cells back with its gap (#1515)", async () => {
    const item = (id: string, text: string) => ({
      id,
      text,
      url: `/${text}`,
      openInNewTab: false,
      bold: false,
      underline: false,
    });
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      settings: buildFixtureTemplate().settings,
      blocks: [
        createSectionBlock({
          columns: "1",
          children: [
            [
              createMenuBlock({
                items: [item("a", "agenda"), item("c", "contact")],
                separator: "|",
                separatorColor: "#cccccc",
                spacing: 30,
                textAlign: "right",
              }),
            ],
          ],
        }),
      ],
    };
    const mjml = await renderToMjml(original);
    expect(mjml).toContain("<!--[if mso]></td><td style=");

    const { content, report } = convertMjmlTemplate(mjml);
    const menu = (content.blocks[0] as SectionBlock)
      .children[0][0] as MenuBlock;

    expect(menu).toMatchObject({
      type: "menu",
      separator: "|",
      separatorColor: "#cccccc",
      spacing: 30,
      textAlign: "right",
    });
    expect(menu.items.map(({ text, url }) => [text, url])).toEqual([
      ["agenda", "/agenda"],
      ["contact", "/contact"],
    ]);
    expect(
      report.entries.find(({ sourceType }) => sourceType === "mj-text")?.status,
    ).toBe("converted");
  });

  it.each([
    ["a space separator with no gap", " ", 0],
    ["an empty separator", "", 12],
  ])(
    "imports a menu with %s and a bold item back as it was",
    async (_label, separator, spacing) => {
      const original: TemplateContent = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        settings: buildFixtureTemplate().settings,
        blocks: [
          createSectionBlock({
            columns: "1",
            children: [
              [
                createMenuBlock({
                  items: [
                    {
                      id: "a",
                      text: "agenda",
                      url: "/agenda",
                      openInNewTab: false,
                      bold: true,
                      underline: false,
                    },
                    {
                      id: "c",
                      text: "contact",
                      url: "/contact",
                      openInNewTab: false,
                      bold: false,
                      underline: false,
                    },
                  ],
                  separator,
                  spacing,
                }),
              ],
            ],
          }),
        ],
      };
      const { content } = convertMjmlTemplate(await renderToMjml(original));
      const menu = (content.blocks[0] as SectionBlock)
        .children[0][0] as MenuBlock;

      expect(menu.type).toBe("menu");
      expect(menu.separator).toBe(separator);
      expect(menu.spacing).toBe(spacing);
      expect(menu.items.map(({ bold }) => bold)).toEqual([true, false]);
    },
  );

  it("keeps literal Outlook property text in a paragraph", () => {
    const source =
      "<mjml><mj-body><mj-section><mj-column><mj-text><p>mso-line-height-alt:21px is documentation</p></mj-text></mj-column></mj-section></mj-body></mjml>";
    const { content } = convertMjmlTemplate(source);
    const section = content.blocks[0] as SectionBlock;
    expect((section.children[0][0] as ParagraphBlock).content).toBe(
      "<p>mso-line-height-alt:21px is documentation</p>",
    );
  });

  it("keeps an authored alternate line height on an inline span", () => {
    const source =
      '<mjml><mj-body><mj-section><mj-column><mj-text><p><span style="mso-line-height-alt:30px">Hello</span></p></mj-text></mj-column></mj-section></mj-body></mjml>';
    const { content } = convertMjmlTemplate(source);
    const section = content.blocks[0] as SectionBlock;
    expect((section.children[0][0] as ParagraphBlock).content).toBe(
      '<p><span style="mso-line-height-alt:30px">Hello</span></p>',
    );
  });

  it.each([
    ["a:b;mso-line-height-alt:1px;c:d", "a:b;c:d"],
    ["mso-line-height-alt:1px;c:d", "c:d"],
    ["a:b;mso-line-height-alt:1px", "a:b"],
    ["mso-line-height-alt:1px", null],
  ])(
    "removes a foreign paragraph alternate at any position: %s",
    (style, expected) => {
      const source = `<mjml><mj-body><mj-section><mj-column><mj-text><p style="${style}">Text</p></mj-text></mj-column></mj-section></mj-body></mjml>`;
      const { content } = convertMjmlTemplate(source);
      const section = content.blocks[0] as SectionBlock;
      expect((section.children[0][0] as ParagraphBlock).content).toBe(
        expected === null ? "<p>Text</p>" : `<p style="${expected}">Text</p>`,
      );
    },
  );

  it("keeps a foreign div of links as paragraph content", () => {
    const source =
      '<mjml><mj-body><mj-section><mj-column><mj-text><div><a href="/">Link</a></div></mj-text></mj-column></mj-section></mj-body></mjml>';
    const { content } = convertMjmlTemplate(source);
    const section = content.blocks[0] as SectionBlock;
    expect(section.children[0][0].type).toBe("paragraph");
    expect((section.children[0][0] as ParagraphBlock).content).toContain(
      '<div><a href="/">Link</a></div>',
    );
  });

  it("keeps a Word-styled div of prose and a link as paragraph content", () => {
    const source =
      '<mjml><mj-body><mj-section><mj-column><mj-text><div style="mso-line-height-alt:21px">Prose <a href="/">Link</a></div></mj-text></mj-column></mj-section></mj-body></mjml>';
    const { content } = convertMjmlTemplate(source);
    const section = content.blocks[0] as SectionBlock;
    expect(section.children[0][0].type).toBe("paragraph");
    expect((section.children[0][0] as ParagraphBlock).content).toContain(
      'Prose <a href="/">Link</a>',
    );
  });
  it("reproduces the template structurally", async () => {
    const original = buildFixtureTemplate();
    const mjml = await renderToMjml(original);
    const { content } = convertMjmlTemplate(mjml);

    // The renderer gives the unknown font "Inter" the default fallback, and the
    // importer keeps that stack, since only a built-in's own stack collapses.
    const expected = {
      ...original,
      settings: {
        ...original.settings,
        fontFamily: "'Inter', Arial, sans-serif",
      },
    };
    expect(normalize(content)).toEqual(normalize(expected));
  });

  it("reads a fractional paragraph gap back without a foreign class", async () => {
    const paragraph = createParagraphBlock({
      content: "<p>One.</p><p>Two.</p>",
    });
    paragraph.paragraphSpacing = 4.5;
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      blocks: [paragraph],
      settings: { ...buildFixtureTemplate().settings, width: 600 },
    };
    const mjml = await renderToMjml(original);
    expect(mjml).toContain("tpl-rich-text-4_5");

    const { content, report } = convertMjmlTemplate(mjml);
    const imported = content.blocks
      .flatMap((block) =>
        block.type === "section" ? block.children.flat() : [block],
      )
      .find((block) => block.type === "paragraph");
    expect(imported).toMatchObject({
      type: "paragraph",
      paragraphSpacing: 4.5,
    });
    expect(JSON.stringify(report)).not.toContain("tpl-rich-text-4_5");
  });

  it("reads a 40% button back as 40% without a foreign tpl-button-full class", async () => {
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      blocks: [
        createSectionBlock({
          columns: "1",
          children: [
            [
              createButtonBlock({
                text: "Share",
                url: "https://pct.test",
                width: "40%",
              }),
            ],
          ],
        }),
      ],
      settings: { ...buildFixtureTemplate().settings, width: 600 },
    };
    const mjml = await renderToMjml(original);
    expect(mjml).toContain('width="40%"');
    expect(mjml).toContain('css-class="tpl-button-full"');

    const { content, report } = convertMjmlTemplate(mjml);
    const button = content.blocks
      .flatMap((block) =>
        block.type === "section" ? block.children.flat() : [block],
      )
      .find((block) => block.type === "button");
    expect(button).toMatchObject({ type: "button", width: "40%" });
    const entry = report.entries.find(
      (item) => item.sourceType === "mj-button",
    );
    expect(entry).toMatchObject({ status: "converted" });
    expect(entry?.note).toBeUndefined();
    expect(JSON.stringify(report)).not.toContain("tpl-button-full");
  });

  it("reads a 200% button line-height back and leaves 120% unset", async () => {
    const settings = { ...buildFixtureTemplate().settings, width: 600 };
    const wrapped = (button: ReturnType<typeof createButtonBlock>) =>
      ({
        schemaVersion: CURRENT_SCHEMA_VERSION,
        blocks: [
          createSectionBlock({
            columns: "1",
            children: [[button]],
          }),
        ],
        settings,
      }) satisfies TemplateContent;

    const tall = createButtonBlock({
      text: "Register for the annual conference and dinner",
      url: "https://example.com/register",
      width: "40%",
      fontSize: 16,
      lineHeight: 2,
    });
    const tallMjml = await renderToMjml(wrapped(tall));
    expect(tallMjml).toContain('line-height="200%"');
    expect(tallMjml).toContain('width="40%"');
    const { content: tallContent } = convertMjmlTemplate(tallMjml);
    const tallButton = tallContent.blocks
      .flatMap((block) =>
        block.type === "section" ? block.children.flat() : [block],
      )
      .find((block) => block.type === "button");
    expect(tallButton).toMatchObject({
      type: "button",
      width: "40%",
      lineHeight: 2,
      fontSize: 16,
    });

    const plain = createButtonBlock({
      text: "Go",
      url: "https://example.com",
      fontSize: 14,
    });
    const plainMjml = await renderToMjml(wrapped(plain));
    expect(plainMjml).toContain('line-height="120%"');
    const { content: plainContent } = convertMjmlTemplate(plainMjml);
    const plainButton = plainContent.blocks
      .flatMap((block) =>
        block.type === "section" ? block.children.flat() : [block],
      )
      .find((block) => block.type === "button");
    expect(plainButton).toMatchObject({ type: "button", fontSize: 14 });
    expect(plainButton && "lineHeight" in plainButton).toBe(false);
  });

  it.each(["Button", "A < B & C"])(
    "imports the rendered button label as plain text: %s",
    async (text) => {
      const original: TemplateContent = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        blocks: [
          createSectionBlock({
            columns: "1",
            children: [[createButtonBlock({ text })]],
          }),
        ],
        settings: { ...buildFixtureTemplate().settings, width: 600 },
      };
      const mjml = await renderToMjml(original);
      const { content, report } = convertMjmlTemplate(mjml);
      const section = content.blocks[0] as SectionBlock;
      const button = section.children[0][0];
      expect(button.type).toBe("button");
      expect((button as ReturnType<typeof createButtonBlock>).text).toBe(text);
      expect(
        report.entries.find((entry) => entry.sourceType === "mj-button")
          ?.status,
      ).toBe("converted");
    },
  );

  it("round-trips a 50 / 33.33 / 16.67 section, stacking and grouped", async () => {
    const settings = { ...buildFixtureTemplate().settings, width: 600 };
    const section = (stackOnMobile: false | undefined) =>
      createSectionBlock({
        columns: "3",
        columnWidths: [50, 33.33, 16.67],
        children: [[], [], []],
        ...(stackOnMobile === false ? { stackOnMobile } : {}),
      });

    for (const stackOnMobile of [undefined, false] as const) {
      const original: TemplateContent = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        blocks: [section(stackOnMobile)],
        settings,
      };
      const mjml = await renderToMjml(original);
      expect(mjml).toContain('width="50%"');
      expect(mjml).toContain('width="33.33%"');
      expect(mjml).toContain('width="16.67%"');
      if (stackOnMobile === false) expect(mjml).toContain("<mj-group>");

      const { content, report } = convertMjmlTemplate(mjml);
      expect(content.blocks[0]).toMatchObject({
        type: "section",
        columns: "3",
        columnWidths: [50, 33.33, 16.67],
        ...(stackOnMobile === false ? { stackOnMobile: false } : {}),
      });
      const entry = report.entries.find(
        (item) => item.sourceType === "mj-section",
      );
      expect(entry).toMatchObject({ status: "converted" });
      expect(entry?.note).toBeUndefined();
    }
  });

  it("imports widths that scale onto a preset as that preset, and reads its render back converted", async () => {
    const mjml = `<mjml><mj-body width="600px">
      <mj-section><mj-column width="45%"><mj-text>A</mj-text></mj-column><mj-column width="45%"><mj-text>B</mj-text></mj-column></mj-section>
      <mj-section><mj-column width="30%"><mj-text>C</mj-text></mj-column><mj-column width="60%"><mj-text>D</mj-text></mj-column></mj-section>
    </mj-body></mjml>`;
    const sectionsOf = (content: TemplateContent) =>
      content.blocks.filter(
        (block): block is SectionBlock => block.type === "section",
      );
    const sectionEntries = (result: ReturnType<typeof convertMjmlTemplate>) =>
      result.report.entries.filter(
        (entry) => entry.sourceType === "mj-section",
      );

    const imported = convertMjmlTemplate(mjml);
    const sections = sectionsOf(imported.content);
    expect(sections.map((section) => section.columns)).toEqual(["2", "1-2"]);
    expect(sections.map((section) => section.columnWidths)).toEqual([
      undefined,
      undefined,
    ]);
    const entries = sectionEntries(imported);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      status: "approximated",
      note: 'Column widths 45%, 45% have no exact Templatical layout; resolved to "2".',
    });
    expect(entries[1]).toMatchObject({
      status: "approximated",
      note: 'Column widths 30%, 60% have no exact Templatical layout; resolved to "1-2".',
    });

    const rendered = await renderToMjml(imported.content);
    expect(rendered).toContain('width="33.33%"');
    expect(rendered).toContain('width="66.67%"');
    const reimported = convertMjmlTemplate(rendered);
    const again = sectionsOf(reimported.content);
    expect(again.map((section) => section.columns)).toEqual(["2", "1-2"]);
    expect(again.map((section) => section.columnWidths)).toEqual([
      undefined,
      undefined,
    ]);
    for (const entry of sectionEntries(reimported)) {
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    }
    expect(sectionEntries(reimported)).toHaveLength(2);
  });

  it("converts every element with no approximations at all", async () => {
    const mjml = await renderToMjml(buildFixtureTemplate());
    const { report } = convertMjmlTemplate(mjml);

    // The full-width button's own class must not come back as a dropped one,
    // so this case cannot pass because the renderer stopped emitting it.
    expect(mjml).toContain('css-class="tpl-button-full"');
    expect(mjml).toContain('background-url="https://cdn.test/hero.jpg"');
    expect(mjml).toContain('background-url="https://cdn.test/band.png"');
    expect(mjml).toContain('<mj-hero mode="fixed-height"');
    expect(report.summary.approximated).toBe(0);
    expect(report.summary.htmlFallback).toBe(0);
    expect(report.summary.skipped).toBe(0);
    expect(report.summary.converted).toBe(report.summary.total);
    expect(report.warnings).toEqual([]);
  });

  it("preserves a top-level section's display condition exactly", async () => {
    const mjml = await renderToMjml(buildFixtureTemplate());
    const { content } = convertMjmlTemplate(mjml);
    const conditional = content.blocks.find((b) => b.displayCondition);

    expect(conditional?.displayCondition?.before).toBe("{% if pro %}");
    expect(conditional?.displayCondition?.after).toBe("{% endif %}");
  });

  it("preserves a display condition nested inside a section column exactly", async () => {
    const mjml = await renderToMjml(buildFixtureTemplate());
    const { content } = convertMjmlTemplate(mjml);
    const nested = content.blocks
      .flatMap((b) => (b.type === "section" ? b.children.flat() : []))
      .find((b) => b.displayCondition);

    expect(nested?.displayCondition?.before).toBe("{% if member %}");
    expect(nested?.displayCondition?.after).toBe("{% endif %}");
  });

  it("preserves single-viewport visibility", async () => {
    const mjml = await renderToMjml(buildFixtureTemplate());
    const { content } = convertMjmlTemplate(mjml);
    const hidden = JSON.stringify(content).match(/"mobile":false/g);

    expect(hidden).toHaveLength(1);
  });

  it("reads a full-width image in a wrapper-framed hero back as full", async () => {
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      blocks: [
        createSectionBlock({
          columns: "1",
          children: [
            [
              createImageBlock({
                src: "https://cdn.test/inner.png",
                alt: "Inner",
                width: "full",
              }),
            ],
          ],
          backgroundImage: {
            url: "https://cdn.test/hero-banner.jpg",
            size: "cover",
            position: { x: "center", y: "top" },
            repeat: false,
            naturalWidth: 560,
            naturalHeight: 373,
          },
          hero: { height: "image", verticalAlign: "top" },
          wrapper: { padding: { top: 0, right: 20, bottom: 0, left: 20 } },
        }),
      ],
      settings: buildFixtureTemplate().settings,
    };
    const mjml = await renderToMjml(original);

    // The renderer emits a full image at the hero's box, 560px inside the
    // wrapper's padding; the import has to read that width back as "full",
    // not freeze it at 560px.
    expect(mjml).toMatch(/<mj-image[^>]*width="560px"/);

    const { content, report } = convertMjmlTemplate(mjml);
    const hero = content.blocks[0] as SectionBlock;
    expect(hero.children[0][0]).toMatchObject({ type: "image", width: "full" });
    expect(report.summary.approximated).toBe(0);
    expect(report.summary.converted).toBe(report.summary.total);
  });

  it("preserves a hard <br> line break without duplicating or mis-nesting it", async () => {
    const mjml = await renderToMjml(buildFixtureTemplate());
    const { content } = convertMjmlTemplate(mjml);

    const paragraphs = content.blocks
      .flatMap((b) => (b.type === "section" ? b.children.flat() : [b]))
      .filter((b): b is ParagraphBlock => b.type === "paragraph");
    const withBreak = paragraphs.find((p) => p.content.includes("Line one"));

    expect(withBreak?.content).toBe("<p>Line one<br>Line two</p>");
  });

  it("imports renderer-derived heading and link styles as inheritance (#1608)", async () => {
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      settings: {
        width: 600,
        backgroundColor: "#ffffff",
        textColor: "#202224",
        linkUnderline: true,
        fontFamily: "Arial",
        locale: "en",
      },
      blocks: [
        createSectionBlock({
          columns: "1",
          children: [
            [
              createTitleBlock({
                content: '<a href="https://example.com/title">Launch</a>',
                level: 1,
                color: "#ff3549",
                fontFamily: "Times New Roman",
              }),
              createMenuBlock({
                items: [
                  {
                    id: "home",
                    text: "Home",
                    url: "https://example.com/",
                    openInNewTab: false,
                    bold: false,
                    underline: false,
                  },
                  {
                    id: "shop",
                    text: "Shop",
                    url: "https://example.com/shop",
                    openInNewTab: false,
                    bold: false,
                    underline: false,
                  },
                ],
              }),
              createParagraphBlock({
                content:
                  '<p><span style="color:#00aa00"><a href="https://example.com/green">Green</a></span></p>',
              }),
            ],
          ],
        }),
      ],
    };

    const mjml = await renderToMjml(original);
    const { content, report } = convertMjmlTemplate(mjml);
    const section = content.blocks[0] as SectionBlock;
    const title = section.children[0][0];
    const menu = section.children[0][1] as MenuBlock;
    const paragraph = section.children[0][2] as ParagraphBlock;

    expect(normalize(content)).toEqual(normalize(original));
    expect(title).toMatchObject({
      type: "title",
      color: "#ff3549",
      fontFamily: "Times New Roman",
      content: '<a href="https://example.com/title">Launch</a>',
    });
    expect(menu.items.map((item) => "color" in item)).toEqual([false, false]);
    expect(paragraph.content).toBe(
      '<p><span style="color:#00aa00"><a href="https://example.com/green">Green</a></span></p>',
    );
    expect(report.entries.every((entry) => entry.status === "converted")).toBe(
      true,
    );
    expect(report.summary.approximated).toBe(0);
  });

  it("converts a title whose first paragraph has a uniform span size", async () => {
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      settings: {
        width: 600,
        backgroundColor: "#ffffff",
        textColor: "#202224",
        linkUnderline: true,
        fontFamily: "Arial",
        locale: "en",
      },
      blocks: [
        createTitleBlock({
          content: '<p><span style="font-size:24px">Sale</span></p>',
          level: 1,
        }),
      ],
    };

    const mjml = await renderToMjml(original);
    expect(mjml).toContain('<h1 style="margin:0;font-size:24px;');
    const { content, report } = convertMjmlTemplate(mjml);
    const title = (content.blocks[0] as SectionBlock)
      .children[0][0] as TitleBlock;
    expect(title.content).toBe(
      '<p><span style="font-size:24px">Sale</span></p>',
    );
    expect(report.entries[0]?.status).toBe("converted");
    expect(report.summary.approximated).toBe(0);
    expect(await renderToMjml(content)).toContain(
      '<h1 style="margin:0;font-size:24px;',
    );
  });

  it("keeps a title colour that equals the document text colour (#1608)", async () => {
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      settings: {
        width: 600,
        backgroundColor: "#ffffff",
        textColor: "#202224",
        linkUnderline: true,
        fontFamily: "Arial",
        locale: "en",
      },
      blocks: [
        createSectionBlock({
          columns: "1",
          children: [
            [
              createTitleBlock({
                content: "Owned colour",
                level: 1,
                color: "#202224",
              }),
            ],
          ],
        }),
      ],
    };

    const mjml = await renderToMjml(original);
    const { content, report } = convertMjmlTemplate(mjml);
    const title = (content.blocks[0] as SectionBlock).children[0][0];

    expect(normalize(content)).toEqual(normalize(original));
    expect(title).toMatchObject({ type: "title", color: "#202224" });
    expect(title).not.toHaveProperty("fontFamily");
    expect(report.summary.approximated).toBe(0);
  });

  it("keeps a title font that equals the document font (#1608)", async () => {
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      settings: {
        width: 600,
        backgroundColor: "#ffffff",
        textColor: "#202224",
        linkUnderline: true,
        fontFamily: "Arial",
        locale: "en",
      },
      blocks: [
        createSectionBlock({
          columns: "1",
          children: [
            [
              createTitleBlock({
                content: "Owned font",
                level: 1,
                fontFamily: "Arial",
              }),
            ],
          ],
        }),
      ],
    };

    const mjml = await renderToMjml(original);
    const { content, report } = convertMjmlTemplate(mjml);
    const title = (content.blocks[0] as SectionBlock).children[0][0];

    expect(normalize(content)).toEqual(normalize(original));
    expect(title).toMatchObject({ type: "title", fontFamily: "Arial" });
    expect(title).not.toHaveProperty("color");
    expect(report.summary.approximated).toBe(0);
  });

  it("drops a link colour copied from an ancestor colour marked important (#1608)", async () => {
    const original: TemplateContent = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      settings: {
        width: 600,
        backgroundColor: "#ffffff",
        textColor: "#202224",
        linkUnderline: true,
        fontFamily: "Arial",
        locale: "en",
      },
      blocks: [
        createSectionBlock({
          columns: "1",
          children: [
            [
              createParagraphBlock({
                content:
                  '<p><span style="color:#ff3549 !important"><a href="https://example.com">Go</a></span></p>',
              }),
            ],
          ],
        }),
      ],
    };

    const mjml = await renderToMjml(original);
    const { content, report } = convertMjmlTemplate(mjml);
    const paragraph = (content.blocks[0] as SectionBlock)
      .children[0][0] as ParagraphBlock;

    expect(paragraph.content).toBe(
      '<p><span style="color:#ff3549 !important"><a href="https://example.com">Go</a></span></p>',
    );
    expect(normalize(content)).toEqual(normalize(original));
    expect(report.summary.approximated).toBe(0);
  });
});

/**
 * An RTL template, where the renderer puts `align="right"` on every paragraph
 * (`renderers/paragraph.ts`). Right is the start edge there, so the importer
 * must leave each paragraph's markup as it was, and keep the alignment a
 * paragraph states in its own markup.
 */
function buildRtlTemplate(
  direction: Pick<TemplateSettings, "locale" | "direction">,
): TemplateContent {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    blocks: [
      createSectionBlock({
        columns: "2",
        children: [
          [
            createTitleBlock({
              content: "Hello",
              level: 2,
              textAlign: "right",
            }),
            createParagraphBlock({ content: "<p>At the start edge</p>" }),
            createParagraphBlock({
              content: '<p style="text-align: center;">In the middle</p>',
            }),
          ],
          [
            createParagraphBlock({
              content:
                '<p style="text-align: left;"><span style="color: #ff0000;">left</span></p>',
            }),
          ],
        ],
      }),
    ],
    settings: {
      width: 600,
      backgroundColor: "#ffffff",
      textColor: "#222222",
      linkUnderline: true,
      fontFamily: "Arial",
      ...direction,
    },
  };
}

describe.each([
  { name: "an RTL locale", direction: { locale: "ar" } },
  {
    name: "an explicit direction",
    direction: { locale: "en", direction: "rtl" as const },
  },
])("round trip: an RTL template from $name", ({ direction }) => {
  it("reproduces the template structurally", async () => {
    const original = buildRtlTemplate(direction);
    const mjml = await renderToMjml(original);

    // The title and all three paragraphs carry align="right", so this case
    // cannot pass because the renderer stopped emitting it.
    expect(mjml.match(/<mj-text[^>]*align="right"/g)).toHaveLength(4);

    const { content } = convertMjmlTemplate(mjml);
    expect(normalize(content)).toEqual(normalize(original));
  });

  it("converts every element with no approximations at all", async () => {
    const mjml = await renderToMjml(buildRtlTemplate(direction));
    const { report } = convertMjmlTemplate(mjml);

    expect(report.summary.total).toBe(5);
    expect(report.summary.converted).toBe(5);
    expect(report.warnings).toEqual([]);
  });
});

describe("round trip: an explicit link colour inside <font color> (#1608)", () => {
  const anchorStyles = (mjml: string): string[] =>
    [...mjml.matchAll(/<a href="\/go"[^>]*style="([^"]*)"/g)].map(
      (match) => match[1],
    );

  it.each([
    {
      kind: "paragraph",
      block: () =>
        createParagraphBlock({
          content:
            '<p><font color="#f00"><a href="/go" style="color:#202224">Go</a></font></p>',
        }),
    },
    {
      kind: "title",
      block: () =>
        createTitleBlock({
          content:
            '<font color="#f00"><a href="/go" style="color:#202224">Go</a></font>',
          level: 2,
        }),
    },
  ])(
    "keeps the anchor's #202224 after re-export in $kind content",
    async ({ block }) => {
      const original: TemplateContent = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        settings: {
          width: 600,
          backgroundColor: "#ffffff",
          textColor: "#202224",
          linkUnderline: true,
          fontFamily: "Arial",
          locale: "en",
        },
        blocks: [createSectionBlock({ columns: "1", children: [[block()]] })],
      };

      const firstMjml = await renderToMjml(original);
      expect(anchorStyles(firstMjml)).toEqual([
        "text-decoration:underline;color:#202224",
      ]);

      const { content } = convertMjmlTemplate(firstMjml);
      const secondMjml = await renderToMjml(content);

      expect(anchorStyles(secondMjml)).toEqual(anchorStyles(firstMjml));
    },
  );
});

/**
 * A table cell's anchor takes the same cascade the renderer inlines
 * (`renderers/table.ts`): the anchor, then `settings.linkColor`, then the
 * nearest inline colour, then the table's colour, then `settings.textColor`.
 * Colour and underline the renderer copied on must not stay in the cell, or
 * a later document link colour cannot reach the link (#1608).
 */
function tableCellTemplate(
  cell: string,
  options: { linkColor?: string; tableColor?: string } = {},
): TemplateContent {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    settings: {
      width: 600,
      backgroundColor: "#ffffff",
      textColor: "#202224",
      linkUnderline: true,
      fontFamily: "Arial",
      locale: "en",
      ...(options.linkColor !== undefined
        ? { linkColor: options.linkColor }
        : {}),
    },
    blocks: [
      createTableBlock({
        hasHeaderRow: false,
        ...(options.tableColor !== undefined
          ? { color: options.tableColor }
          : {}),
        rows: [
          {
            id: generateId(),
            cells: [{ id: generateId(), content: cell }],
          },
        ],
      }),
    ],
  };
}

function importedTableCell(content: TemplateContent): string {
  const section = content.blocks[0] as SectionBlock;
  const table = section.children[0][0];
  if (table.type !== "table") {
    throw new Error(`expected a table, received ${table.type}`);
  }
  return table.rows[0].cells[0].content;
}

describe("round trip: table-cell links inherit colour (#1608)", () => {
  it("drops the colour and underline the renderer wrote, so a new linkColor reaches the cell", async () => {
    const original = tableCellTemplate('<a href="/x">X</a>', {
      linkColor: "#ff6600",
    });

    const mjml = await renderToMjml(original);
    expect(mjml).toContain(
      '<a href="/x" style="color:#ff6600;text-decoration:underline">X</a>',
    );

    const { content } = convertMjmlTemplate(mjml);
    expect(importedTableCell(content)).toBe('<a href="/x">X</a>');

    content.settings.linkColor = "#0000ff";
    const again = await renderToMjml(content);
    expect(again).toContain(
      '<a href="/x" style="color:#0000ff;text-decoration:underline">X</a>',
    );
  });

  it("keeps a cell anchor colour the source set, and drops only the inherited underline", async () => {
    const original = tableCellTemplate(
      '<a href="/x" style="color:#112233">X</a>',
      { linkColor: "#ff6600" },
    );

    const mjml = await renderToMjml(original);
    expect(mjml).toContain(
      '<a href="/x" style="text-decoration:underline;color:#112233">X</a>',
    );

    const { content } = convertMjmlTemplate(mjml);
    expect(importedTableCell(content)).toBe(
      '<a href="/x" style="color:#112233">X</a>',
    );

    content.settings.linkColor = "#0000ff";
    const again = await renderToMjml(content);
    expect(again).toContain(
      '<a href="/x" style="text-decoration:underline;color:#112233">X</a>',
    );
    expect(again).not.toContain("color:#0000ff");
  });

  it("drops a colour inherited from the table block, so a later linkColor reaches the cell", async () => {
    const original = tableCellTemplate('<a href="/x">X</a>', {
      tableColor: "#123456",
    });

    const mjml = await renderToMjml(original);
    expect(mjml).toContain(
      '<a href="/x" style="color:#123456;text-decoration:underline">X</a>',
    );

    const { content } = convertMjmlTemplate(mjml);
    const table = (content.blocks[0] as SectionBlock)
      .children[0][0] as TableBlock;
    expect(table.color).toBe("#123456");
    expect(importedTableCell(content)).toBe('<a href="/x">X</a>');

    content.settings.linkColor = "#0000ff";
    const again = await renderToMjml(content);
    expect(again).toContain(
      '<a href="/x" style="color:#0000ff;text-decoration:underline">X</a>',
    );
  });
});
