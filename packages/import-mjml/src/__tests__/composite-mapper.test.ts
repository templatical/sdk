import { createRequire } from "node:module";
import {
  elementIdIssues,
  createDefaultTemplateContent,
} from "@templatical/types";
import { load } from "cheerio";
import type { Cheerio, CheerioAPI } from "cheerio";
import type { Element } from "domhandler";
import { describe, expect, it } from "vitest";
import type {
  MenuBlock,
  SocialIconsBlock,
  TableBlock,
} from "@templatical/types";
import {
  buildAttributeCascade,
  resolveAttributes,
} from "../attribute-resolver";
import { convertElement } from "../block-mapper";
import type { ConvertContext, Converted } from "../block-base";

function oneBlock(converted: Converted | Converted[] | null): Converted {
  if (converted == null || Array.isArray(converted)) {
    throw new Error("expected a single converted block");
  }
  return converted;
}

function convert(markup: string, selector: string) {
  const $: CheerioAPI = load(`<mjml><mj-body>${markup}</mj-body></mjml>`, {
    xml: { xmlMode: false, recognizeSelfClosing: true },
  });
  const ctx: ConvertContext = {
    $,
    cascade: buildAttributeCascade($),
    containerWidth: 600,
    contentWidth: 600,
    columnPadding: 0,
    direction: "ltr",
    warnings: [],
  };
  const $el = $(selector).first() as unknown as Cheerio<Element>;
  void resolveAttributes($el, ctx.cascade);
  return { result: oneBlock(convertElement($el, ctx)), ctx };
}

/**
 * Same as {@link convert}, with an `<mj-head>` block to seed the attribute
 * cascade. Scoped to `mj-body <selector>`: a head carrying its own
 * `<mj-attributes><mj-navbar .../>` (or `<mj-table>`) declaration means the
 * bare selector would match that declaration first, not the content element
 * under test — the same scoping `text-inference.test.ts`'s `convertWithHead`
 * uses.
 */
function convertWithHead(head: string, markup: string, selector: string) {
  const $: CheerioAPI = load(
    `<mjml><mj-head>${head}</mj-head><mj-body>${markup}</mj-body></mjml>`,
    { xml: { xmlMode: false, recognizeSelfClosing: true } },
  );
  const ctx: ConvertContext = {
    $,
    cascade: buildAttributeCascade($),
    containerWidth: 600,
    contentWidth: 600,
    columnPadding: 0,
    direction: "ltr",
    warnings: [],
  };
  const $el = $(`mj-body ${selector}`).first() as unknown as Cheerio<Element>;
  void resolveAttributes($el, ctx.cascade);
  return { result: oneBlock(convertElement($el, ctx)), ctx };
}

describe("mj-social", () => {
  it("recovers platforms from the name attribute (hand-written MJML)", () => {
    const { result } = convert(
      `<mj-social align="left" icon-size="24px">
         <mj-social-element name="facebook" href="https://fb.test/x" />
         <mj-social-element name="linkedin" href="https://li.test/x" />
       </mj-social>`,
      "mj-social",
    );
    const block = result.block as SocialIconsBlock;
    expect(
      elementIdIssues({ ...createDefaultTemplateContent(), blocks: [block] }),
    ).toEqual([]);

    expect(block.type).toBe("social");
    expect(block.align).toBe("left");
    expect(block.iconSize).toBe("small");
    expect(block.icons.map((i) => [i.platform, i.url])).toEqual([
      ["facebook", "https://fb.test/x"],
      ["linkedin", "https://li.test/x"],
    ]);
    expect(result.entry.status).toBe("converted");
  });

  it("recovers platforms from the src filename (Templatical output has no name)", () => {
    const { result } = convert(
      `<mj-social align="center" icon-padding="0">
         <mj-social-element src="https://cdn.test/icons/circle/instagram.png" href="https://ig.test/x" icon-size="32px" padding="0 14px 0 0" border-radius="50%" />
         <mj-social-element src="https://cdn.test/icons/circle/youtube.png" href="https://yt.test/x" icon-size="32px" padding="0 0px 0 0" border-radius="50%" />
       </mj-social>`,
      "mj-social",
    );
    const block = result.block as SocialIconsBlock;

    expect(block.icons.map((i) => i.platform)).toEqual([
      "instagram",
      "youtube",
    ]);
    expect(block.iconSize).toBe("medium");
    expect(block.iconStyle).toBe("circle");
    expect(block.spacing).toBe(14);
  });

  it("reads the style and tone from a one-tone icon folder", () => {
    const styleOf = (dir: string) => {
      const block = convert(
        `<mj-social>
           <mj-social-element src="https://cdn.test/icons/${dir}/github.png" href="https://gh.test/x" border-radius="50%" />
         </mj-social>`,
        "mj-social",
      ).result.block as SocialIconsBlock;
      return [block.iconStyle, block.iconTone];
    };

    expect(styleOf("circle-dark")).toEqual(["circle", "dark"]);
    expect(styleOf("plain-light")).toEqual(["plain", "light"]);
    expect(styleOf("plain")).toEqual(["plain", undefined]);
    // An unknown tone is not a Templatical folder: the radius decides.
    expect(styleOf("rounded-neon")).toEqual(["circle", undefined]);
  });

  it("maps x to twitter and strips a -noshare suffix", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element name="x" href="https://x.test/a" />
         <mj-social-element name="facebook-noshare" href="https://fb.test/a" />
       </mj-social>`,
      "mj-social",
    );

    expect(
      (result.block as SocialIconsBlock).icons.map((i) => i.platform),
    ).toEqual(["twitter", "facebook"]);
  });

  it("strips pack suffixes from a src filename (facebook-round-outlined.png)", () => {
    // Icon packs append style tokens to the platform slug. The stem is not
    // a SocialPlatform until those tokens are stripped, so the icon used to
    // fall through to "website" and the platform name vanished.
    const { result } = convert(
      `<mj-social>
         <mj-social-element src="https://cdn.test/icons/facebook-round-outlined.png" href="https://fb.test/autumn" />
         <mj-social-element src="https://cdn.test/icons/youtube-round-outlined.png" href="https://yt.test/autumn" />
       </mj-social>`,
      "mj-social",
    );
    const block = result.block as SocialIconsBlock;

    expect(block.icons.map((i) => [i.platform, i.url])).toEqual([
      ["facebook", "https://fb.test/autumn"],
      ["youtube", "https://yt.test/autumn"],
    ]);
    expect(result.entry.status).toBe("converted");
    expect("note" in result.entry).toBe(false);
  });

  it("keeps an image whose file names no platform as a custom icon, even when alt names one", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element src="https://cdn.test/pack/icon-17.png" alt="Instagram" href="https://ig.test/autumn" />
       </mj-social>`,
      "mj-social",
    );
    const { id, ...icon } = (result.block as SocialIconsBlock).icons[0];

    expect(id).toEqual(expect.any(String));
    expect(icon).toEqual({
      platform: "custom",
      imageUrl: "https://cdn.test/pack/icon-17.png",
      alt: "Instagram",
      url: "https://ig.test/autumn",
    });
    expect(result.entry.status).toBe("converted");
  });

  it("reads alt as the platform name when there is no src", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element alt="Instagram" href="https://ig.test/autumn" />
       </mj-social>`,
      "mj-social",
    );
    const block = result.block as SocialIconsBlock;

    expect(block.icons[0]).toEqual({
      id: expect.any(String),
      platform: "instagram",
      url: "https://ig.test/autumn",
    });
    expect(result.entry.status).toBe("converted");
  });

  it("maps xing from the name, the src filename, and the alt", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element name="xing" href="https://www.xing.com/pages/a" />
         <mj-social-element src="https://cdn.test/icons/circle/xing.png" href="https://www.xing.com/pages/b" />
         <mj-social-element alt="XING" href="https://www.xing.com/pages/c" />
       </mj-social>`,
      "mj-social",
    );
    expect(
      (result.block as SocialIconsBlock).icons.map((icon) => [
        icon.platform,
        icon.url,
      ]),
    ).toEqual([
      ["xing", "https://www.xing.com/pages/a"],
      ["xing", "https://www.xing.com/pages/b"],
      ["xing", "https://www.xing.com/pages/c"],
    ]);
    expect(result.entry.status).toBe("converted");
  });

  it("imports the renderer's custom icon as a custom icon", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element src="https://cdn.example.com/artsy.png" alt="Artsy" href="https://artsy.net" icon-size="32px" padding="0 10px 0 0" border-radius="0" background-color="transparent" css-class="tpl-social-custom"></mj-social-element>
       </mj-social>`,
      "mj-social",
    );
    const block = result.block as SocialIconsBlock;
    const { id, ...icon } = block.icons[0];

    expect(id).toEqual(expect.any(String));
    expect(icon).toEqual({
      platform: "custom",
      imageUrl: "https://cdn.example.com/artsy.png",
      alt: "Artsy",
      url: "https://artsy.net",
    });
    expect(result.entry.status).toBe("converted");
    expect(result.entry.note).toBeUndefined();
  });

  it("keeps a rendered custom icon custom when its file is named after a network", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element src="https://cdn.example.com/uploads/facebook.png" alt="Facebook" href="https://fb.test/gold" css-class="tpl-social-custom" />
       </mj-social>`,
      "mj-social",
    );
    const { id, ...icon } = (result.block as SocialIconsBlock).icons[0];

    expect(id).toEqual(expect.any(String));
    expect(icon).toEqual({
      platform: "custom",
      imageUrl: "https://cdn.example.com/uploads/facebook.png",
      alt: "Facebook",
      url: "https://fb.test/gold",
    });
    expect(result.entry.status).toBe("converted");
    expect(JSON.stringify(result)).not.toContain("tpl-social-custom");
  });

  it("reads the platform from a network-named file when the custom marker is absent", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element src="https://cdn.example.com/uploads/facebook.png" href="https://fb.test/a" />
       </mj-social>`,
      "mj-social",
    );

    expect((result.block as SocialIconsBlock).icons[0]).toEqual({
      id: expect.any(String),
      platform: "facebook",
      url: "https://fb.test/a",
    });
  });

  it("imports an unrecognised icon with a src as a custom icon and keeps a recognised neighbour", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element name="facebook" href="https://fb.test/a" />
         <mj-social-element src="https://cdn.example.com/mastodon.png" alt="Mastodon" href="https://m.test/a" />
       </mj-social>`,
      "mj-social",
    );
    const block = result.block as SocialIconsBlock;

    expect(block.icons.map((icon) => icon.platform)).toEqual([
      "facebook",
      "custom",
    ]);
    expect(block.icons[1]).toMatchObject({
      imageUrl: "https://cdn.example.com/mastodon.png",
      alt: "Mastodon",
      url: "https://m.test/a",
    });
    expect(result.entry.status).toBe("converted");
    expect(result.entry.note).toBeUndefined();
  });

  it("omits alt on a custom icon when the alt attribute is blank", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element src="https://cdn.example.com/artsy.png" alt="  " href="https://artsy.net" />
       </mj-social>`,
      "mj-social",
    );
    const icon = (result.block as SocialIconsBlock).icons[0];

    expect(icon).toMatchObject({
      platform: "custom",
      imageUrl: "https://cdn.example.com/artsy.png",
      url: "https://artsy.net",
    });
    expect(icon).not.toHaveProperty("alt");
    expect(result.entry.status).toBe("converted");
  });

  it("keeps a custom icon with no href as an empty link", () => {
    const { result } = convert(
      `<mj-social>
         <mj-social-element src="https://cdn.example.com/artsy.png" alt="Artsy" />
       </mj-social>`,
      "mj-social",
    );
    const { id, ...icon } = (result.block as SocialIconsBlock).icons[0];

    expect(id).toEqual(expect.any(String));
    expect(icon).toEqual({
      platform: "custom",
      imageUrl: "https://cdn.example.com/artsy.png",
      alt: "Artsy",
      url: "",
    });
  });

  it("names an imageless unknown icon by its alt when it has no name", () => {
    const { result } = convert(
      '<mj-social><mj-social-element alt="Mastodon" href="https://m.test/a" /></mj-social>',
      "mj-social",
    );
    const icon = (result.block as SocialIconsBlock).icons[0];

    expect(icon).toEqual({
      id: expect.any(String),
      platform: "website",
      url: "https://m.test/a",
    });
    expect(result.entry.note).toBe(
      'Unrecognised social platform "Mastodon" mapped to "website".',
    );
  });

  it("adds no note for an imageless icon with nothing to name it", () => {
    const { result } = convert(
      '<mj-social><mj-social-element href="https://m.test/a" /></mj-social>',
      "mj-social",
    );
    const icon = (result.block as SocialIconsBlock).icons[0];

    expect(icon).toEqual({
      id: expect.any(String),
      platform: "website",
      url: "https://m.test/a",
    });
    expect(result.entry.note).toBeUndefined();
  });

  it("falls back to website for an unknown platform and reports it", () => {
    const { result } = convert(
      '<mj-social><mj-social-element name="mastodon" href="https://m.test/a" /></mj-social>',
      "mj-social",
    );
    const block = result.block as SocialIconsBlock;

    expect(block.icons[0].platform).toBe("website");
    expect(block.icons[0].url).toBe("https://m.test/a");
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      'Unrecognised social platform "mastodon" mapped to "website".',
    );
  });

  it("reads a 4px radius as solid and reports the outlined ambiguity", () => {
    const { result } = convert(
      '<mj-social><mj-social-element href="https://x.test" border-radius="4px" name="github" /></mj-social>',
      "mj-social",
    );

    expect((result.block as SocialIconsBlock).iconStyle).toBe("solid");
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      'Icon border-radius 4px maps to both "solid" and "outlined"; resolved to "solid".',
    );
  });

  it("reports a non-standard icon size and resolves it to the nearest known size", () => {
    const { result } = convert(
      `<mj-social icon-size="40px">
         <mj-social-element name="facebook" href="https://fb.test/x" />
       </mj-social>`,
      "mj-social",
    );
    const block = result.block as SocialIconsBlock;

    expect(block.iconSize).toBe("medium");
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      'Icon size 40px is not one of 24/32/48; resolved to "medium".',
    );
  });

  it("returns null for an mj-social with no elements", () => {
    const $: CheerioAPI = load(
      "<mjml><mj-body><mj-social /></mj-body></mjml>",
      {
        xml: { xmlMode: false, recognizeSelfClosing: true },
      },
    );
    const ctx: ConvertContext = {
      $,
      cascade: buildAttributeCascade($),
      containerWidth: 600,
      contentWidth: 600,
      columnPadding: 0,
      direction: "ltr",
      warnings: [],
    };
    const $el = $("mj-social").first() as unknown as Cheerio<Element>;

    expect(convertElement($el, ctx)).toBe(null);
  });
});

describe("mj-navbar", () => {
  it("converts links to menu items", () => {
    const { result } = convert(
      `<mj-navbar align="left">
         <mj-navbar-link href="/a" color="#112233">Alpha</mj-navbar-link>
         <mj-navbar-link href="/b" target="_blank">Beta</mj-navbar-link>
       </mj-navbar>`,
      "mj-navbar",
    );
    const block = result.block as MenuBlock;

    expect(block.type).toBe("menu");
    expect(block.textAlign).toBe("left");
    expect(block.items.map((i) => [i.text, i.url, i.openInNewTab])).toEqual([
      ["Alpha", "/a", false],
      ["Beta", "/b", true],
    ]);
    expect(block.items[0].color).toBe("#112233");
    expect(result.entry).toEqual({
      sourceTag: "mj-navbar",
      templaticalBlockType: "menu",
      status: "converted",
    });
  });

  it("matches MJML 5 navbar base URL concatenation for relative, absolute and empty hrefs", async () => {
    const navbar =
      '<mj-navbar base-url="https://shop.test"><mj-navbar-link href="/buy">Buy</mj-navbar-link><mj-navbar-link href="https://other.test/x">Other</mj-navbar-link><mj-navbar-link href="">Home</mj-navbar-link></mj-navbar>';
    const { result } = convert(navbar, "mj-navbar");
    const urls = (result.block as MenuBlock).items.map((item) => item.url);
    const mjml2html = createRequire(
      new URL("../../../renderer/package.json", import.meta.url),
    )("mjml") as (source: string) => Promise<{ html: string }>;
    const compiled = await mjml2html(
      `<mjml><mj-body><mj-section><mj-column>${navbar}</mj-column></mj-section></mj-body></mjml>`,
    );
    const $compiled = load(compiled.html);
    const compiledUrls = $compiled("a.mj-link")
      .toArray()
      .map((link) => $compiled(link).attr("href"));

    expect(urls).toEqual([
      "https://shop.test/buy",
      "https://shop.testhttps://other.test/x",
      "https://shop.test",
    ]);
    expect(compiledUrls).toEqual(urls);
  });

  it("keeps an absent href empty under a navbar base URL", () => {
    const { result } = convert(
      '<mj-navbar base-url="https://shop.test"><mj-navbar-link>Plain</mj-navbar-link></mj-navbar>',
      "mj-navbar",
    );

    expect((result.block as MenuBlock).items[0].url).toBe("");
  });

  it("keeps an absent href empty when a navbar has no base URL", () => {
    const { result } = convert(
      "<mj-navbar><mj-navbar-link>Plain</mj-navbar-link></mj-navbar>",
      "mj-navbar",
    );

    expect((result.block as MenuBlock).items[0].url).toBe("");
  });

  it("does not read the document's mj-attributes cascade as its own font-family", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-navbar font-family="Georgia" /></mj-attributes>',
      '<mj-navbar><mj-navbar-link href="/a">Alpha</mj-navbar-link></mj-navbar>',
      "mj-navbar",
    );
    const block = result.block as MenuBlock;

    expect("fontFamily" in block).toBe(false);
  });

  it("reads its own font-family over the cascade default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-navbar font-family="Georgia" /></mj-attributes>',
      '<mj-navbar font-family="Verdana"><mj-navbar-link href="/a">Alpha</mj-navbar-link></mj-navbar>',
      "mj-navbar",
    );
    const block = result.block as MenuBlock;

    expect(block.fontFamily).toBe("Verdana");
  });

  it("does not read the document's mj-attributes cascade as a link's own color", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-navbar-link color="#ff0000" /></mj-attributes>',
      '<mj-navbar><mj-navbar-link href="/a">Alpha</mj-navbar-link></mj-navbar>',
      "mj-navbar",
    );
    const block = result.block as MenuBlock;
    const item = block.items[0];

    expect("color" in item).toBe(false);
  });

  it("reads a link's own color over the cascade default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-navbar-link color="#ff0000" /></mj-attributes>',
      '<mj-navbar><mj-navbar-link href="/a" color="#0000ff">Alpha</mj-navbar-link></mj-navbar>',
      "mj-navbar",
    );
    const block = result.block as MenuBlock;

    expect(block.items[0].color).toBe("#0000ff");
  });

  it("returns null for an mj-navbar with no links", () => {
    const $: CheerioAPI = load(
      "<mjml><mj-body><mj-navbar /></mj-body></mjml>",
      {
        xml: { xmlMode: false, recognizeSelfClosing: true },
      },
    );
    const ctx: ConvertContext = {
      $,
      cascade: buildAttributeCascade($),
      containerWidth: 600,
      contentWidth: 600,
      columnPadding: 0,
      direction: "ltr",
      warnings: [],
    };
    const $el = $("mj-navbar").first() as unknown as Cheerio<Element>;

    expect(convertElement($el, ctx)).toBe(null);
  });
});

describe("mj-table", () => {
  it("converts rows, cells and a header row", () => {
    const { result } = convert(
      `<mj-table color="#222222" font-size="14px">
         <tr><th>Item</th><th>Qty</th></tr>
         <tr><td>Mug</td><td>2</td></tr>
       </mj-table>`,
      "mj-table",
    );
    const block = result.block as TableBlock;

    expect(block.type).toBe("table");
    expect(block.hasHeaderRow).toBe(true);
    expect(block.color).toBe("#222222");
    expect(block.fontSize).toBe(14);
    expect(block.rows.map((r) => r.cells.map((c) => c.content))).toEqual([
      ["Item", "Qty"],
      ["Mug", "2"],
    ]);
    expect(result.entry).toEqual({
      sourceTag: "mj-table",
      templaticalBlockType: "table",
      status: "converted",
    });
  });

  it("keeps only the outer table's own rows when a table is nested inside a cell", () => {
    const { result } = convert(
      `<mj-table>
         <tr><td><table><tr><td>inner</td></tr></table></td></tr>
         <tr><td>outer</td></tr>
       </mj-table>`,
      "mj-table",
    );
    const block = result.block as TableBlock;

    expect(block.rows).toHaveLength(2);
    expect(block.rows[0].cells).toHaveLength(1);
    expect(block.rows[0].cells[0].content).toBe("inner");
    expect(block.rows[1].cells.map((c) => c.content)).toEqual(["outer"]);
    expect(result.entry.status).toBe("approximated");
  });

  it("imports cell markup as its text, since table cells are plain text", () => {
    const { result } = convert(
      `<mj-table>
         <tr><td><b>Total</b>:</td><td><a href="https://x.test">$10</a></td></tr>
         <tr><td>Line one<br>line two</td><td><p>First</p><p>Second</p></td></tr>
       </mj-table>`,
      "mj-table",
    );
    const block = result.block as TableBlock;

    expect(block.rows.map((r) => r.cells.map((c) => c.content))).toEqual([
      ["Total:", "$10"],
      ["Line one line two", "First Second"],
    ]);
    expect(result.entry).toEqual({
      sourceTag: "mj-table",
      templaticalBlockType: "table",
      status: "approximated",
      note: "Table cells hold plain text; formatting, links, images and line breaks inside cells were dropped.",
    });
  });

  it("separates words at a rule or other block boundary and joins inline markup", () => {
    const { result } = convert(
      `<mj-table>
         <tr><td>First<hr>Second</td><td><b>Total</b>:</td></tr>
         <tr><td><pre>Code</pre>after</td><td><dl><dt>Term</dt><dd>Meaning</dd></dl></td></tr>
         <tr><td>First<center>Second</center>Third</td><td>a<custom-tag>b</custom-tag></td></tr>
         <tr><td>One<i>Two</i><span>Three</span><code>Four</code></td><td>x</td></tr>
         <tr><td>H<big>2</big>O</td><td>a<nobr>b</nobr><acronym>c</acronym></td></tr>
         <tr><td><output>Total</output>:</td><td>long<wbr>word <ruby>漢<rp>(</rp><rt>kan</rt><rp>)</rp></ruby></td></tr>
         <tr><td><ruby><rb>漢</rb><rtc><rt>kan</rt></rtc></ruby>字</td><td><button>Buy</button>:</td></tr>
       </mj-table>`,
      "mj-table",
    );
    const block = result.block as TableBlock;

    expect(block.rows.map((r) => r.cells.map((c) => c.content))).toEqual([
      ["First Second", "Total:"],
      ["Code after", "Term Meaning"],
      ["First Second Third", "a b"],
      ["OneTwoThreeFour", "x"],
      ["H2O", "abc"],
      ["Total:", "longword 漢(kan)"],
      ["漢kan字", "Buy:"],
    ]);
  });

  it("keeps merge tags and boundary non-breaking spaces, and names dropped images", () => {
    const { result } = convert(
      `<mj-table>
         <tr><td>Hi <span data-merge-tag="{{first_name}}">First Name</span></td><td>&nbsp;Price&nbsp;</td></tr>
       </mj-table>`,
      "mj-table",
    );
    const block = result.block as TableBlock;
    expect(block.rows[0].cells.map((c) => c.content)).toEqual([
      "Hi {{first_name}}",
      "\u00a0Price\u00a0",
    ]);
    expect(result.entry.status).toBe("converted");

    const images = convert(
      '<mj-table><tr><td><img src="https://x.test/a.png" alt="A"></td></tr></mj-table>',
      "mj-table",
    ).result;
    expect(images.entry).toMatchObject({
      status: "approximated",
      note: "Table cells hold plain text; formatting, links, images and line breaks inside cells were dropped.",
    });
  });

  it("keeps a merge tag's own whitespace while collapsing the text around it", () => {
    const { result } = convert(
      `<mj-table><tr><td>Hi   <span data-merge-tag="{{ name | default: 'A  B' }}">Name</span></td></tr></mj-table>`,
      "mj-table",
    );
    const block = result.block as TableBlock;
    expect(block.rows[0].cells[0].content).toBe(
      "Hi {{ name | default: 'A  B' }}",
    );
  });

  it("decodes character references once, so the renderer's escape is the only one", () => {
    const { result } = convert(
      "<mj-table><tr><td>a &lt; b &amp; c</td><td>{{ price }}</td></tr></mj-table>",
      "mj-table",
    );
    const block = result.block as TableBlock;

    expect(block.rows[0].cells.map((c) => c.content)).toEqual([
      "a < b & c",
      "{{ price }}",
    ]);
    expect(result.entry.status).toBe("converted");
  });

  it("converts an ordinary flat two-row table with no nesting", () => {
    const { result } = convert(
      `<mj-table>
         <tr><td>A1</td><td>A2</td></tr>
         <tr><td>B1</td><td>B2</td></tr>
       </mj-table>`,
      "mj-table",
    );
    const block = result.block as TableBlock;

    expect(block.hasHeaderRow).toBe(false);
    expect(block.rows.map((r) => r.cells.map((c) => c.content))).toEqual([
      ["A1", "A2"],
      ["B1", "B2"],
    ]);
  });

  it("does not read the document's mj-attributes cascade as its own color or font-family", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia" /><mj-table color="#123456" /></mj-attributes>',
      "<mj-table><tr><td>a</td></tr></mj-table>",
      "mj-table",
    );
    const block = result.block as TableBlock;

    expect("color" in block).toBe(false);
    expect("fontFamily" in block).toBe(false);
  });

  it("reads its own color and font-family over the cascade default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia" /><mj-table color="#123456" /></mj-attributes>',
      '<mj-table color="#abcdef" font-family="Verdana"><tr><td>a</td></tr></mj-table>',
      "mj-table",
    );
    const block = result.block as TableBlock;

    expect(block.color).toBe("#abcdef");
    expect(block.fontFamily).toBe("Verdana");
  });

  it("returns null for an mj-table with no rows", () => {
    const $: CheerioAPI = load("<mjml><mj-body><mj-table /></mj-body></mjml>", {
      xml: { xmlMode: false, recognizeSelfClosing: true },
    });
    const ctx: ConvertContext = {
      $,
      cascade: buildAttributeCascade($),
      containerWidth: 600,
      contentWidth: 600,
      columnPadding: 0,
      direction: "ltr",
      warnings: [],
    };
    const $el = $("mj-table").first() as unknown as Cheerio<Element>;

    expect(convertElement($el, ctx)).toBe(null);
  });
});
