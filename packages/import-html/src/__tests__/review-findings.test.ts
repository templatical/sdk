import { readFileSync } from "node:fs";
import { load } from "cheerio";
import { describe, expect, it } from "vitest";
import { readColumnWidth, resolveColumnRatio } from "../column-ratio";
import { convertHtmlTemplate } from "../converter";
import { resolveCssStyles } from "../css-resolver";
import {
  parseBackgroundShorthand,
  parseStyleAttribute,
  readCssBackground,
} from "../style-parser";

function fixture(name: string): string {
  return readFileSync(
    new URL(`./fixtures/${name}.html`, import.meta.url),
    "utf8",
  );
}

describe("review finding probes", () => {
  it("ignores media inside CDO and CDC tokens", () => {
    const $ = load(fixture("review-cdo-media-only"));
    resolveCssStyles($);
    expect($("p").attr("style")).toBeUndefined();
  });

  it("keeps a rule before CDO-wrapped media", () => {
    const $ = load(fixture("review-cdo-after-rule"));
    resolveCssStyles($);
    expect($("p").attr("style")).toBe("color: red");
  });

  it("applies a selector wrapped in CDO and CDC tokens", () => {
    const $ = load(fixture("review-cdo-selector"));
    resolveCssStyles($);
    expect($("p").attr("style")).toBe("color: red");
  });

  it("keeps a comment before media from hiding the at-rule", () => {
    const $ = load(fixture("review-comment-media"));
    resolveCssStyles($);
    expect($("p").attr("style")).toBe("color: red");
  });

  it("keeps an escaped quote and semicolon in a CSS URL", () => {
    const $ = load(fixture("review-escaped-url"));
    const styles = parseStyleAttribute($("div").attr("style"));
    expect(styles).toEqual({
      "background-image": 'url("hero\\";v2.png")',
      color: "red",
    });
    expect(readCssBackground(styles, "Section", 600)?.image.url).toBe(
      'hero";v2.png',
    );
    expect(
      parseBackgroundShorthand(
        'url("hero\\";v2.png") center / cover no-repeat',
      ),
    ).toEqual({
      color: "",
      url: 'hero";v2.png',
      size: "cover",
      position: "center",
      repeat: "no-repeat",
      layers: 1,
    });
  });

  it("keeps an @ inside a CSS URL and resolves the following rule", () => {
    const $ = load(fixture("review-at-rule-boundary"));
    resolveCssStyles($);
    expect(parseStyleAttribute($("p").attr("style"))).toEqual({
      "background-image": 'url("hero@2x.png")',
      color: "red",
    });
  });

  it("gives a class selector priority over a later type selector", () => {
    const $ = load(fixture("review-specificity"));
    resolveCssStyles($);
    expect(parseStyleAttribute($("p").attr("style"))).toEqual({ color: "red" });
  });

  it("lets stylesheet !important beat normal inline style and removes inline priority syntax", () => {
    const $ = load(fixture("review-important"));
    resolveCssStyles($);
    expect(parseStyleAttribute($("p").attr("style"))).toEqual({
      color: "red",
      display: "none",
    });
  });

  it("recognizes an inline important hidden preheader without a stylesheet", () => {
    const result = convertHtmlTemplate(fixture("review-inline-important"));
    expect(result.content.settings.preheaderText).toBe("Preview");
    expect(result.content.blocks).toHaveLength(1);
  });

  it("keeps an earlier inline important declaration over a later normal one", () => {
    expect(parseStyleAttribute("display:none!important;display:block")).toEqual(
      {
        display: "none",
      },
    );
  });

  it("uses the smaller explicit width when a column also has a cap", () => {
    const $ = load(fixture("review-column-cap"));
    const widths = $("div")
      .toArray()
      .map((el) =>
        readColumnWidth(
          undefined,
          parseStyleAttribute($(el).attr("style")),
          undefined,
        ),
      );
    expect(widths).toEqual([
      { unit: "px", value: 200 },
      { unit: "px", value: 200 },
    ]);
    expect(resolveColumnRatio(widths, "2")).toEqual({ layout: "2" });
  });
});
