import { SdkError } from "@templatical/types";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { convertHtmlTemplate } from "../converter";
import type { Block, SectionBlock } from "@templatical/types";

const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function fixture(name: string): string {
  return readFileSync(join(FIXTURE_DIR, name), "utf-8");
}

function findBlock<T extends Block["type"]>(
  blocks: Block[],
  type: T,
): Extract<Block, { type: T }> | undefined {
  for (const block of blocks) {
    if (block.type === type) return block as Extract<Block, { type: T }>;
    if (block.type === "section") {
      const section = block as SectionBlock;
      for (const col of section.children) {
        const found = findBlock(col, type);
        if (found) return found;
      }
    }
  }
  return undefined;
}

it("keeps alpha rounded to zero transparent on a button and divider", () => {
  const fill = "rgba(255,0,0,0.0004)";
  const { content } = convertHtmlTemplate(
    `<html><body><table><tr><td><a href="https://example.test" style="background-color:${fill};padding:10px">Go</a><hr style="border-top:1px solid ${fill}"></td></tr></table></body></html>`,
  );
  expect(findBlock(content.blocks, "button")?.backgroundColor).toBe(
    "transparent",
  );
  expect(findBlock(content.blocks, "divider")).toBeUndefined();
});

it("keeps a transparent background shorthand on a standalone button", () => {
  for (const fill of ["rgba(255,0,0,0.0004)", "rgba(0,0,0,0)"]) {
    const { content } = convertHtmlTemplate(
      `<html><body><table><tr><td><a href="https://example.test" style="background:${fill};padding:10px">Go</a><p>After</p></td></tr></table></body></html>`,
    );
    expect(findBlock(content.blocks, "button")?.backgroundColor).toBe(
      "transparent",
    );
  }
});

describe("convertHtmlTemplate — input validation", () => {
  it("throws on non-string input", () => {
    // @ts-expect-error - intentional bad input
    expect(() => convertHtmlTemplate(null)).toThrow(/expected a string/);
    // @ts-expect-error - intentional bad input
    expect(() => convertHtmlTemplate(123)).toThrow(/expected a string/);
  });

  it("throws on empty string input", () => {
    expect(() => convertHtmlTemplate("")).toThrow(/empty/);
    expect(() => convertHtmlTemplate("   ")).toThrow(/empty/);
  });
});

describe("convertHtmlTemplate — minimal email", () => {
  const result = convertHtmlTemplate(fixture("minimal.html"));

  it("returns a content + report shape", () => {
    expect(result.content).toBeDefined();
    expect(result.content.blocks).toBeInstanceOf(Array);
    expect(result.content.settings).toBeDefined();
    expect(result.report).toBeDefined();
    expect(result.report.entries).toBeInstanceOf(Array);
  });

  it("extracts settings from body styles + table width", () => {
    expect(result.content.settings.backgroundColor).toBe("#f5f5f5");
    expect(result.content.settings.fontFamily).toBe("Arial");
    expect(result.content.settings.width).toBe(600);
  });

  it("produces three section blocks (one per row)", () => {
    expect(result.content.blocks).toHaveLength(3);
    expect(result.content.blocks[0].type).toBe("section");
  });

  it("converts h1 to title block", () => {
    const title = findBlock(result.content.blocks, "title");
    expect(title).toBeDefined();
    expect(title!.level).toBe(1);
    expect(title!.content).toContain("Welcome aboard");
  });

  it("converts p to paragraph block", () => {
    const para = findBlock(result.content.blocks, "paragraph");
    expect(para).toBeDefined();
    expect(para!.content).toContain("Thanks for signing up");
  });

  it("recognizes styled anchor in cell as button block", () => {
    const button = findBlock(result.content.blocks, "button");
    expect(button).toBeDefined();
    expect(button!.text).toBe("Verify email");
    expect(button!.url).toBe("https://example.com/verify");
    expect(button!.openInNewTab).toBe(true);
    expect(button!.backgroundColor).toBe("#4f46e5");
  });

  it("report summary counts converted entries", () => {
    expect(result.report.summary.total).toBeGreaterThan(0);
    expect(result.report.summary.converted).toBeGreaterThan(0);
    expect(result.report.summary.skipped).toBe(0);
  });
});

describe("convertHtmlTemplate — multi-column", () => {
  const result = convertHtmlTemplate(fixture("multi-column.html"));

  it("two-column row produces section with columns='2'", () => {
    const first = result.content.blocks[0] as SectionBlock;
    expect(first.type).toBe("section");
    expect(first.columns).toBe("2");
    expect(first.children).toHaveLength(2);
  });

  it("three-column row produces section with columns='3'", () => {
    const second = result.content.blocks[1] as SectionBlock;
    expect(second.type).toBe("section");
    expect(second.columns).toBe("3");
    expect(second.children).toHaveLength(3);
  });

  it("four-column row keeps columns='4' and does not flatten", () => {
    const third = result.content.blocks[2] as SectionBlock;
    expect(third.type).toBe("section");
    expect(third.columns).toBe("4");
    expect(third.children).toHaveLength(4);
    expect(
      result.report.warnings.find((w) => w.includes("flattened")),
    ).toBeUndefined();
  });
});

describe("convertHtmlTemplate — <style> block resolution", () => {
  const result = convertHtmlTemplate(fixture("with-style-block.html"));

  it("body class background resolves into settings", () => {
    expect(result.content.settings.backgroundColor).toBe("#efefef");
  });

  it("h1 color comes from <style> rule", () => {
    const title = findBlock(result.content.blocks, "title");
    expect(title).toBeDefined();
    expect(title!.color).toBe("#ff0000");
  });

  it("p font-size comes from <style> rule", () => {
    const para = findBlock(result.content.blocks, "paragraph");
    expect(para).toBeDefined();
    expect(para!.content).toContain("font-size: 14px");
  });

  it("@media rules are not applied", () => {
    const title = findBlock(result.content.blocks, "title");
    expect(title!.color).not.toBe("#0000ff");
  });
});

describe("convertHtmlTemplate — preheader", () => {
  const result = convertHtmlTemplate(fixture("preheader.html"));

  it("captures hidden preheader div text into settings", () => {
    expect(result.content.settings.preheaderText).toBe(
      "Preheader text shown in inbox preview.",
    );
  });

  it("does not emit a paragraph block for the preheader", () => {
    const para = findBlock(result.content.blocks, "paragraph");
    expect(para).toBeUndefined();
  });
});

describe("convertHtmlTemplate — packaging bands", () => {
  it("uses the fixed inner content width for settings and image sizing", () => {
    const { content } = convertHtmlTemplate(fixture("fixed-content-band.html"));
    expect(content.settings.width).toBe(480);
    const image = findBlock(content.blocks, "image");
    expect(image?.width).toBe("full");
  });

  it("uses a fixed inner table's capped displayed width", () => {
    const html =
      '<table role="presentation" width="100%" bgcolor="#eeeeee"><tr><td>' +
      '<table role="presentation" width="480" style="width:480px;max-width:360px"><tr><td><p>Copy</p></td></tr></table>' +
      "</td></tr></table>";
    expect(convertHtmlTemplate(html).content.settings.width).toBe(360);
    expect(
      convertHtmlTemplate(html.replace(";max-width:360px", "")).content.settings
        .width,
    ).toBe(480);
  });

  it("keeps the fallback width when inner tables disagree", () => {
    const { content } = convertHtmlTemplate(
      fixture("ambiguous-content-band.html"),
    );
    expect(content.settings.width).toBe(600);
  });
});

describe("convertHtmlTemplate — hidden content", () => {
  it("keeps a hidden leading link as preheader without importing hidden nodes", () => {
    const { content, report } = convertHtmlTemplate(
      fixture("hidden-content.html"),
    );
    expect(content.settings.preheaderText).toBe("Preview");
    expect(content.blocks).toHaveLength(1);
    expect(findBlock(content.blocks, "paragraph")?.content).toBe(
      "<p>Visible</p>",
    );
    expect(
      report.entries.filter(
        (entry) => entry.templaticalBlockType === "section",
      ),
    ).toHaveLength(1);
    expect(
      report.entries.filter((entry) => entry.status === "skipped"),
    ).toEqual([
      {
        sourceTag: "table",
        templaticalBlockType: null,
        status: "skipped",
        note: "Hidden content was not imported because @media rules that could reveal it are not applied.",
      },
      {
        sourceTag: "div",
        templaticalBlockType: null,
        status: "skipped",
        note: "Hidden content was not imported because @media rules that could reveal it are not applied.",
      },
    ]);
  });

  it("sizes settings from visible content after removing a hidden band", () => {
    const { content, report } = convertHtmlTemplate(
      fixture("hidden-width-band.html"),
    );
    expect(content.settings.width).toBe(600);
    expect(content.settings.preheaderText).toBeUndefined();
    expect(
      report.entries.filter((entry) => entry.status === "skipped"),
    ).toEqual([
      {
        sourceTag: "table",
        templaticalBlockType: null,
        status: "skipped",
        note: "Hidden content was not imported because @media rules that could reveal it are not applied.",
      },
    ]);
    expect(findBlock(content.blocks, "paragraph")?.content).toBe(
      "<p>Visible</p>",
    );
  });
});

describe("convertHtmlTemplate — spacer and divider", () => {
  const result = convertHtmlTemplate(fixture("spacer-and-divider.html"));

  it("recognizes empty cell with height as spacer", () => {
    const spacer = findBlock(result.content.blocks, "spacer");
    expect(spacer).toBeDefined();
    expect(spacer!.height).toBe(40);
  });

  it("converts hr to divider", () => {
    const divider = findBlock(result.content.blocks, "divider");
    expect(divider).toBeDefined();
    expect(divider!.thickness).toBe(2);
    expect(divider!.color).toBe("#cccccc");
  });

  it("spans the column with a divider that states no width", () => {
    const divider = findBlock(result.content.blocks, "divider");
    expect(divider!.width).toBe("full");
  });
});

describe("convertHtmlTemplate — button line height", () => {
  // A percentage or em line height inherits as the length it computes to on
  // the cell; a number inherits as a number.
  it("resolves a cell's relative line height against the cell's font size", () => {
    const lineHeightOf = (cellStyle: string, anchorStyle = "") => {
      const { content } = convertHtmlTemplate(
        "<!doctype html><html><body>" +
          `<table width="600"><tr><td style="background-color:#0f766e;${cellStyle}">` +
          `<a href="https://x.test" style="color:#ffffff;${anchorStyle}">Go</a>` +
          "</td></tr></table></body></html>",
      );
      const button = (content.blocks[0] as SectionBlock).children[0]![0];
      if (button?.type !== "button") throw new Error("expected a button");
      return button.lineHeight;
    };
    expect(
      lineHeightOf("font-size:20px;line-height:150%", "font-size:10px"),
    ).toBe(3);
    expect(
      lineHeightOf("font-size:20px;line-height:1.5em", "font-size:10px"),
    ).toBe(3);
    expect(lineHeightOf("line-height:150%", "font-size:12px")).toBe(2);
    expect(lineHeightOf("font-size:20px;line-height:2", "font-size:10px")).toBe(
      2,
    );
    expect(
      lineHeightOf(
        "font-size:20px;line-height:150%",
        "font-size:10px;line-height:2",
      ),
    ).toBe(2);
    expect(
      lineHeightOf(
        "font-size:20px;line-height:150%",
        "font-size:10px;line-height:inherit",
      ),
    ).toBe(3);
  });

  it("notes a cell font size it cannot read and resolves against 16px", () => {
    const { content, report } = convertHtmlTemplate(
      "<!doctype html><html><body>" +
        '<table width="600"><tr><td style="background-color:#0f766e;font-size:2em;line-height:150%">' +
        '<a href="https://x.test" style="color:#ffffff">Go</a>' +
        "</td></tr></table></body></html>",
    );
    const button = (content.blocks[0] as SectionBlock).children[0]![0];
    expect(button?.type === "button" && button.lineHeight).toBe(1.5);
    expect(
      report.entries.find((entry) => entry.templaticalBlockType === "button"),
    ).toEqual({
      sourceTag: "td",
      templaticalBlockType: "button",
      status: "approximated",
      note: 'Button line-height "150%" inherits from font-size "2em", which could not be read; resolved against 16px.',
    });
  });

  it("keeps an inherited ratio when neither the cell nor the anchor sets a font size", () => {
    const entryFor = (anchorStyle: string) => {
      const { content, report } = convertHtmlTemplate(
        "<!doctype html><html><body>" +
          '<table width="600"><tr><td style="background-color:#0f766e;line-height:150%">' +
          `<a href="https://x.test" style="color:#ffffff;${anchorStyle}">Go</a>` +
          "</td></tr></table></body></html>",
      );
      const button = (content.blocks[0] as SectionBlock).children[0]![0];
      const entry = report.entries.find(
        (e) => e.templaticalBlockType === "button",
      );
      return {
        lineHeight: button?.type === "button" ? button.lineHeight : null,
        status: entry?.status,
        note: entry?.note,
      };
    };
    expect(entryFor("")).toEqual({
      lineHeight: 1.5,
      status: "converted",
      note: undefined,
    });
    // The anchor's 12px is known, the cell's inherited size is not.
    expect(entryFor("font-size:12px")).toEqual({
      lineHeight: 2,
      status: "approximated",
      note: 'Button line-height "150%" inherits from a font-size that is not stated; resolved against 16px.',
    });
  });

  it("reads a cell button's line height from the anchor or the cell", () => {
    const { content, report } = convertHtmlTemplate(
      "<!doctype html><html><body>" +
        '<table width="600"><tr>' +
        '<td style="background-color:#0f766e;font-size:20px;line-height:30px"><a href="https://x.test/a" style="color:#ffffff">Cell</a></td>' +
        '<td style="background-color:#0f766e"><a href="https://x.test/b" style="color:#ffffff;line-height:auto">Odd</a></td>' +
        "</tr></table></body></html>",
    );
    const section = content.blocks[0];
    if (section?.type !== "section") throw new Error("expected a section");
    expect(
      section.children.map((column) =>
        column.map((block) =>
          block.type === "button" ? [block.text, block.lineHeight] : null,
        ),
      ),
    ).toEqual([[["Cell", 1.5]], [["Odd", undefined]]]);
    expect(
      report.entries
        .filter((entry) => entry.templaticalBlockType === "button")
        .map(({ status, note }) => ({ status, note })),
    ).toEqual([
      { status: "converted", note: undefined },
      {
        status: "approximated",
        note: 'Button line-height "auto" could not be read; imported at 1.2.',
      },
    ]);
  });
});

describe("convertHtmlTemplate — a px divider that reaches its column spans it", () => {
  function dividerOf(body: string) {
    const { content, report } = convertHtmlTemplate(
      `<!doctype html><html><body>${body}</body></html>`,
    );
    const divider = findBlock(content.blocks, "divider");
    if (!divider) throw new Error("expected a divider block");
    const entry = report.entries.find(
      (e) => e.templaticalBlockType === "divider",
    );
    return { width: divider.width, entry };
  }

  it("measures the column from the template width, less the cell's padding", () => {
    const row = (hr: string) =>
      `<table width="600"><tr><td style="padding:0 24px">${hr}</td></tr></table>`;

    expect(dividerOf(row('<hr width="552">')).width).toBe("full");
    expect(dividerOf(row('<hr width="551">')).width).toBe(551);
  });

  it("measures a column of a multi-column row by its share", () => {
    const row = (hr: string) =>
      '<table width="600"><tr>' +
      `<td width="300" style="padding:0 20px">${hr}</td>` +
      '<td width="300"><p>Beside</p></td>' +
      "</tr></table>";

    // Half of 600, less 20px either side.
    expect(dividerOf(row('<hr width="260">')).width).toBe("full");
    expect(dividerOf(row('<hr width="259">')).width).toBe(259);
  });

  // 420 / 180 is 70 / 30, 3.3pp from 2-1, so the section keeps it as column
  // widths, and each column's room is its share of 600.
  it("measures a column of a custom-width row by its share", () => {
    const convert = (first: string, second: string) =>
      convertHtmlTemplate(
        "<!doctype html><html><body>" +
          '<table width="600"><tr>' +
          `<td width="420">${first}</td>` +
          `<td width="180">${second}</td>` +
          "</tr></table></body></html>",
      );
    const widths = (result: ReturnType<typeof convert>) => {
      const section = result.content.blocks[0];
      if (section?.type !== "section") throw new Error("expected a section");
      return {
        columns: section.columns,
        columnWidths: section.columnWidths,
        dividers: section.children.map((column) =>
          column.map((block) =>
            block.type === "divider" ? block.width : null,
          ),
        ),
        sections: result.report.entries
          .filter((entry) => entry.templaticalBlockType === "section")
          .map(({ status, note }) => ({ status, note })),
      };
    };

    expect(widths(convert('<hr width="420">', '<hr width="180">'))).toEqual({
      columns: "2",
      columnWidths: [70, 30],
      dividers: [["full"], ["full"]],
      sections: [{ status: "converted", note: undefined }],
    });
    expect(
      widths(convert('<hr width="419">', '<hr width="179">')).dividers,
    ).toEqual([[419], [179]]);
  });

  it("counts cellpadding and the section's own padding", () => {
    expect(
      dividerOf(
        '<table width="600" cellpadding="10"><tr><td><hr width="580"></td></tr></table>',
      ).width,
    ).toBe("full");
    expect(
      dividerOf(
        '<table width="600" cellpadding="10"><tr><td><hr width="579"></td></tr></table>',
      ).width,
    ).toBe(579);
    expect(
      dividerOf(
        '<table width="600"><tr style="padding:0 50px"><td><hr width="500"></td></tr></table>',
      ).width,
    ).toBe("full");
  });

  it("counts the padding of a column set's cell at the row's edges", () => {
    const row = (hr: string) =>
      '<table width="600"><tr><td style="padding:0 30px">' +
      '<div style="display:inline-block;width:50%">' +
      `<table role="presentation"><tr><td>${hr}</td></tr></table></div>` +
      '<div style="display:inline-block;width:50%">' +
      '<table role="presentation"><tr><td><p>Beside</p></td></tr></table></div>' +
      "</td></tr></table>";

    // Half of 600, less the 30px the cell pads the row's left edge by.
    expect(dividerOf(row('<hr width="270">')).width).toBe("full");
    expect(dividerOf(row('<hr width="269">')).width).toBe(269);
  });

  it("counts a wrapper cell's padding in a flattened table", () => {
    const row = (hr: string) =>
      '<table width="600"><tr><td><h2>Heading</h2>' +
      '<table role="presentation"><tr><td style="padding:0 20px">' +
      `<table role="presentation"><tr><td>${hr}</td></tr></table>` +
      "</td></tr></table>" +
      "</td></tr></table>";

    expect(dividerOf(row('<hr width="560">')).width).toBe("full");
    expect(dividerOf(row('<hr width="559">')).width).toBe(559);
  });

  it("reads the template width off the outermost table", () => {
    expect(
      dividerOf('<table width="500"><tr><td><hr width="500"></td></tr></table>')
        .width,
    ).toBe("full");
    // With no width stated, the template is 600px wide.
    expect(dividerOf('<hr width="600">').width).toBe("full");
    expect(dividerOf('<hr width="599">').width).toBe(599);
  });

  it("reports the alignment of a divider that stays partial, not of one that spans", () => {
    const row = (hr: string) =>
      `<table width="600"><tr><td>${hr}</td></tr></table>`;

    expect(dividerOf(row('<hr width="600" style="margin:0">')).entry).toEqual({
      sourceTag: "hr",
      templaticalBlockType: "divider",
      status: "converted",
    });
    expect(dividerOf(row('<hr width="300" style="margin:0">')).entry).toEqual({
      sourceTag: "hr",
      templaticalBlockType: "divider",
      status: "approximated",
      note: "The source aligns this divider left; Templatical centres every divider.",
    });
  });
});

describe("convertHtmlTemplate — link underline", () => {
  function linkUnderlineOf(head: string): boolean {
    return convertHtmlTemplate(
      `<!doctype html><html><head>${head}</head><body>` +
        '<table role="presentation"><tr><td><p>Read the <a href="https://x.test">notes</a>.</p></td></tr></table>' +
        "</body></html>",
    ).content.settings.linkUnderline;
  }

  it("underlines links when the source states nothing about them", () => {
    // The browser default, and the SDK's.
    expect(linkUnderlineOf("")).toBe(true);
  });

  it("reads a document-level a { text-decoration: none } rule", () => {
    expect(linkUnderlineOf("<style>a { text-decoration: none; }</style>")).toBe(
      false,
    );
    expect(
      linkUnderlineOf(
        "<style>A { color: #0000ff; text-decoration: none !important }</style>",
      ),
    ).toBe(false);
  });

  it("reads a document-level a { text-decoration: underline } rule", () => {
    expect(
      linkUnderlineOf(
        "<style>a { text-decoration: none; } a { text-decoration: underline; }</style>",
      ),
    ).toBe(true);
  });

  it("ignores rules that do not style every link", () => {
    // A hover state, a scoped selector and a media query each cover only
    // some links, some of the time.
    expect(
      linkUnderlineOf(
        "<style>a:hover { text-decoration: none; } .footer a { text-decoration: none; }" +
          " @media (max-width: 600px) { a { text-decoration: none; } }</style>",
      ),
    ).toBe(true);
  });

  it("reads a rule that also names other selectors", () => {
    expect(
      linkUnderlineOf("<style>a, .link { text-decoration: none; }</style>"),
    ).toBe(false);
  });
});

describe("convertHtmlTemplate — non-table HTML", () => {
  const result = convertHtmlTemplate(fixture("non-table.html"));

  it("still produces blocks (wrapped in a single-column section)", () => {
    expect(result.content.blocks.length).toBeGreaterThan(0);
    const first = result.content.blocks[0] as SectionBlock;
    expect(first.type).toBe("section");
    expect(first.columns).toBe("1");
  });

  it("h1 + p still convert correctly", () => {
    const title = findBlock(result.content.blocks, "title");
    const para = findBlock(result.content.blocks, "paragraph");
    expect(title).toBeDefined();
    expect(para).toBeDefined();
  });
});

describe("convertHtmlTemplate — empty body", () => {
  it("returns empty blocks list with a warning when body has no convertible content", () => {
    const r = convertHtmlTemplate("<html><body></body></html>");
    expect(r.content.blocks).toEqual([]);
    expect(
      r.report.warnings.some((w) => w.includes("No convertible content")),
    ).toBe(true);
  });
});

describe("convertHtmlTemplate — script/noscript stripping", () => {
  it("removes <script> and <noscript> from output", () => {
    const r = convertHtmlTemplate(`
      <html><body>
        <script>alert(1)</script>
        <noscript>fallback</noscript>
        <table><tr><td><p>visible</p></td></tr></table>
      </body></html>
    `);
    const para = findBlock(r.content.blocks, "paragraph");
    expect(para).toBeDefined();
    expect(para!.content).toContain("visible");
    expect(para!.content).not.toContain("alert");
  });
});

describe("convertHtmlTemplate — html-fallback for unknown elements", () => {
  it("preserves unknown custom element as html block", () => {
    const r = convertHtmlTemplate(
      "<html><body><table><tr><td><custom-thing>x</custom-thing></td></tr></table></body></html>",
    );
    const fallback = r.report.entries.find((e) => e.status === "html-fallback");
    expect(fallback).toBeDefined();
    expect(fallback!.sourceTag).toBe("custom-thing");
  });
});

describe("convertHtmlTemplate — data table preservation", () => {
  it("table without layout content preserved as html block with html-fallback status", () => {
    const r = convertHtmlTemplate(
      "<html><body><table><tr><td>Name</td><td>Age</td></tr><tr><td>Ada</td><td>30</td></tr></table></body></html>",
    );
    const dataFallback = r.report.entries.find(
      (e) => e.sourceTag === "table" && e.status === "html-fallback",
    );
    expect(dataFallback).toBeDefined();
  });
});

describe("convertHtmlTemplate — <center> wrapper recursion", () => {
  const result = convertHtmlTemplate(fixture("center-wrapper.html"));

  it("recurses into a <center>-wrapped table and converts its content", () => {
    expect(result.content.blocks).toHaveLength(1);
    const section = result.content.blocks[0] as SectionBlock;
    expect(section.type).toBe("section");
    expect(section.columns).toBe("1");

    const title = findBlock(result.content.blocks, "title");
    expect(title).toBeDefined();
    expect(title!.level).toBe(1);
    expect(title!.content).toContain("Centered heading");

    const para = findBlock(result.content.blocks, "paragraph");
    expect(para).toBeDefined();
    expect(para!.content).toContain("Inside a center-wrapped table");
  });
});

describe("convertHtmlTemplate — <main> wrapper recursion", () => {
  const result = convertHtmlTemplate(fixture("main-wrapper.html"));

  it("recurses into a <main>-wrapped table and converts its content", () => {
    expect(result.content.blocks).toHaveLength(1);
    const section = result.content.blocks[0] as SectionBlock;
    expect(section.type).toBe("section");
    expect(section.columns).toBe("1");

    const title = findBlock(result.content.blocks, "title");
    expect(title).toBeDefined();
    expect(title!.content).toContain("Main heading");

    const para = findBlock(result.content.blocks, "paragraph");
    expect(para).toBeDefined();
    expect(para!.content).toContain("Inside a main-wrapped table");
  });
});

describe("convertHtmlTemplate — div wrapping a table with no loose siblings", () => {
  const result = convertHtmlTemplate(fixture("div-wrapped-table.html"));

  it("emits exactly one section and no spurious empty wrapper section", () => {
    // The wrapping <div> has only the table as a child — no loose content. The
    // flushLoose calls around the table must not emit an empty single-column
    // section, so the result is exactly the table's one section.
    expect(result.content.blocks).toHaveLength(1);
    const section = result.content.blocks[0] as SectionBlock;
    expect(section.type).toBe("section");
    expect(section.columns).toBe("1");

    const para = findBlock(result.content.blocks, "paragraph");
    expect(para).toBeDefined();
    expect(para!.content).toContain("Only table content");

    // None of the sections is an empty wrapper (every column has content).
    const emptySection = result.content.blocks.find(
      (b) =>
        b.type === "section" &&
        (b as SectionBlock).children.every((col) => col.length === 0),
    );
    expect(emptySection).toBeUndefined();
  });
});

describe("convertHtmlTemplate — div wrapping a table with loose siblings", () => {
  it("flushes loose content before AND after the table into their own sections", () => {
    const html = `<!doctype html><html><body>
      <div>
        <h1>Before</h1>
        <table role="presentation"><tr><td><p>Inside</p></td></tr></table>
        <p>After</p>
      </div>
    </body></html>`;
    const { content } = convertHtmlTemplate(html);

    // Three sections: leading loose (h1), the table, trailing loose (p).
    expect(content.blocks).toHaveLength(3);
    expect(content.blocks.every((b) => b.type === "section")).toBe(true);

    const serialized = JSON.stringify(content.blocks);
    const beforeIdx = serialized.indexOf("Before");
    const insideIdx = serialized.indexOf("Inside");
    const afterIdx = serialized.indexOf("After");
    expect(beforeIdx).toBeGreaterThanOrEqual(0);
    expect(insideIdx).toBeGreaterThan(beforeIdx);
    expect(afterIdx).toBeGreaterThan(insideIdx);
  });
});

describe("convertHtmlTemplate — wrapper-div recursion ordering", () => {
  it("keeps loose content before a nested table in source order", () => {
    const html = `<!doctype html><html><body>
      <div>
        <h1>Heading before table</h1>
        <table role="presentation"><tr><td>Inside table cell</td></tr></table>
        <p>Paragraph after table</p>
      </div>
    </body></html>`;

    const { content } = convertHtmlTemplate(html);

    // The blocks array reflects document order, so locate each marker by its
    // position in the serialized tree. With the bug, the table is pushed
    // immediately while loose siblings are flushed only AFTER the loop, so the
    // leading heading lands after the table content.
    const serialized = JSON.stringify(content.blocks);
    const headingIdx = serialized.indexOf("Heading before table");
    const cellIdx = serialized.indexOf("Inside table cell");
    const paraIdx = serialized.indexOf("Paragraph after table");

    expect(headingIdx).toBeGreaterThanOrEqual(0);
    expect(cellIdx).toBeGreaterThanOrEqual(0);
    expect(paraIdx).toBeGreaterThanOrEqual(0);
    expect(headingIdx).toBeLessThan(cellIdx);
    expect(cellIdx).toBeLessThan(paraIdx);
  });
});

describe("convertHtmlTemplate — a table nested more than one container deep", () => {
  const html = `<!doctype html><html><body>
    <div>
      <div>
        <table role="presentation"><tr>
          <td><h1>Left column heading</h1></td>
          <td><p>Right column copy</p></td>
        </tr></table>
      </div>
    </div>
  </body></html>`;

  it("reaches processTable and yields the row's real column layout", () => {
    const { content } = convertHtmlTemplate(html);

    expect(content.blocks).toHaveLength(1);
    const section = content.blocks[0] as SectionBlock;
    expect(section.type).toBe("section");
    // "2" is not the section factory's default, so this cannot be satisfied by
    // a default that merely survived — it is the row's own cell count.
    expect(section.columns).toBe("2");
    expect(section.children).toHaveLength(2);
    expect(section.children.map((col) => col.map((b) => b.type))).toEqual([
      ["title"],
      ["paragraph"],
    ]);
  });

  it("reports the cells' own source tags, not the wrapping containers", () => {
    const { report } = convertHtmlTemplate(html);

    // The two wrapping divs contribute nothing; `tr` is the layout row that
    // produced the section, which is a structural fact rather than a wrapper.
    expect(report.entries.map((entry) => entry.sourceTag)).toEqual([
      "h1",
      "p",
      "tr",
    ]);
    expect(report.summary).toEqual({
      total: 3,
      converted: 3,
      approximated: 0,
      htmlFallback: 0,
      skipped: 0,
    });
  });

  it("leaves no block holding the table subtree as raw markup", () => {
    const { content } = convertHtmlTemplate(html);

    // A container that is not descended into falls to convertElement, where
    // `div` is a text tag — so the whole table lands inside one paragraph's
    // content. No block may carry table markup.
    expect(JSON.stringify(content.blocks)).not.toContain("<table");
    expect(JSON.stringify(content.blocks)).not.toContain("<td");
  });

  it("keeps loose siblings around a deeply nested table in source order", () => {
    const { content } = convertHtmlTemplate(`<!doctype html><html><body>
      <div>
        <h1>Heading before nesting</h1>
        <div>
          <table role="presentation"><tr><td><p>Inside nested table cell</p></td></tr></table>
        </div>
        <p>Paragraph after nesting</p>
      </div>
    </body></html>`);

    // Three sections: leading loose (h1), the nested table, trailing loose (p).
    // The accumulator holding loose blocks is shared across nesting levels, so
    // the heading flushes at the table's position rather than after the walk.
    expect(content.blocks).toHaveLength(3);
    expect(content.blocks.map((b) => b.type)).toEqual([
      "section",
      "section",
      "section",
    ]);

    const serialized = JSON.stringify(content.blocks);
    const headingIdx = serialized.indexOf("Heading before nesting");
    const cellIdx = serialized.indexOf("Inside nested table cell");
    const paraIdx = serialized.indexOf("Paragraph after nesting");
    expect(headingIdx).toBeGreaterThanOrEqual(0);
    expect(headingIdx).toBeLessThan(cellIdx);
    expect(cellIdx).toBeLessThan(paraIdx);
  });

  it("leaves a nested container holding no table as a paragraph", () => {
    const { content, report } = convertHtmlTemplate(`<!doctype html><html><body>
      <div>
        <table role="presentation"><tr><td><h1>Table heading</h1></td></tr></table>
        <div><p>Sidebar note</p></div>
      </div>
    </body></html>`);

    // The descent is gated on the container holding a table. A container
    // without one keeps its text-tag mapping, so the recursion cannot widen
    // into "descend every div" and split ordinary copy into extra blocks.
    expect(content.blocks).toHaveLength(2);
    const loose = content.blocks[1] as SectionBlock;
    expect(loose.columns).toBe("1");
    expect(loose.children).toHaveLength(1);
    expect(loose.children[0].map((b) => b.type)).toEqual(["paragraph"]);
    // In source order: the table cell's heading, the row that made its
    // section, the un-descended container's paragraph, and the synthetic
    // section that collected it.
    expect(report.entries.map((entry) => entry.sourceTag)).toEqual([
      "h1",
      "tr",
      "div",
      "body",
    ]);
  });
});

describe("convertHtmlTemplate — every section is accounted for in the report", () => {
  it("names the synthetic section that collects loose top-level content", () => {
    const { content, report } = convertHtmlTemplate(
      `<!doctype html><html><body><h1>Loose heading</h1><p>Loose copy.</p></body></html>`,
    );

    expect(content.blocks).toHaveLength(1);
    const section = content.blocks[0] as SectionBlock;
    expect(section.type).toBe("section");
    expect(section.children).toHaveLength(1);
    expect(section.children[0].map((b) => b.type)).toEqual([
      "title",
      "paragraph",
    ]);

    // The section has no source row of its own, so `body` is what it came
    // from — a machine-readable marker a caller can filter on without
    // parsing the note.
    expect(report.entries).toEqual([
      { sourceTag: "h1", templaticalBlockType: "title", status: "converted" },
      {
        sourceTag: "p",
        templaticalBlockType: "paragraph",
        status: "converted",
      },
      {
        sourceTag: "body",
        templaticalBlockType: "section",
        status: "converted",
        note: "Loose top-level content was grouped into a synthetic single-column section.",
      },
    ]);
    expect(report.summary).toEqual({
      total: 3,
      converted: 3,
      approximated: 0,
      htmlFallback: 0,
      skipped: 0,
    });
  });

  it("closes the summary arithmetic over a hand-enumerated fixture", () => {
    const { content, report } = convertHtmlTemplate(
      `<!doctype html><html><body>
        <table role="presentation"><tr>
          <td><h1>Left heading</h1></td>
          <td><p>Right copy</p></td>
        </tr></table>
        <table><tr><td>Name</td><td>Age</td></tr><tr><td>Ada</td><td>30</td></tr></table>
      </body></html>`,
    );

    // Enumerated by hand from the markup: the layout row's two cells give a
    // title and a paragraph, the row itself gives a section, and the bare
    // data table falls back to one html block. Four entries, three of them
    // converted and one an html fallback.
    expect(content.blocks.map((b) => b.type)).toEqual(["section", "html"]);
    expect(
      report.entries.map((entry) => [entry.sourceTag, entry.status]),
    ).toEqual([
      ["h1", "converted"],
      ["p", "converted"],
      ["tr", "converted"],
      ["table", "html-fallback"],
    ]);
    expect(report.summary).toEqual({
      total: 4,
      converted: 3,
      approximated: 0,
      htmlFallback: 1,
      skipped: 0,
    });

    // The four status counts partition the entries, so they must sum to the
    // total rather than merely each being under it.
    const { total, converted, approximated, htmlFallback, skipped } =
      report.summary;
    expect(converted + approximated + htmlFallback + skipped).toBe(total);
  });
});

describe("convertHtmlTemplate — a heading a cell's wrapper div hides", () => {
  // The shape mjml@5 compiles an `mj-text` into: the cell holds a plain <div>
  // carrying the visual properties, and that div's whole content is the one
  // block-level element. Reached through the cell walk rather than
  // `convertElement` directly, so this is the seam the block mapper's unwrap
  // has to hold across.
  const html = `<html><body><table><tr><td>
    <div style="font-family:Georgia, serif;font-size:22px;text-align:center;color:#ff0000">
      <h3 style="margin:0;font-size:inherit;color:inherit">Cell heading</h3>
    </div>
    <div style="font-size:14px"><p>Cell copy.</p></div>
  </td></tr></table></body></html>`;

  const result = convertHtmlTemplate(html);

  it("types the heading and keeps the copy beside it", () => {
    const section = result.content.blocks[0] as SectionBlock;
    expect(section.type).toBe("section");
    expect(section.children[0].map((block) => block.type)).toEqual([
      "title",
      "paragraph",
    ]);
  });

  it("keeps the level and the wrapper's styling on the title", () => {
    const title = findBlock(result.content.blocks, "title")!;
    expect(title.level).toBe(3);
    expect(title.content).toBe("<p>Cell heading</p>");
    expect(title.color).toBe("#ff0000");
    expect(title.textAlign).toBe("center");
    expect(title.fontFamily).toBe("Georgia");
  });

  it("names the elements the blocks came from in the report", () => {
    expect(
      result.report.entries.map((entry) => [
        entry.sourceTag,
        entry.templaticalBlockType,
      ]),
    ).toEqual([
      ["h3", "title"],
      // The wrapped <p> keeps its container mapping — see the `p` exclusion in
      // the block mapper's unwrap set.
      ["div", "paragraph"],
      ["tr", "section"],
    ]);
    expect(result.report.warnings).toEqual([]);
  });
});

/**
 * The blocks a template's single synthetic section holds, for the loose-content
 * cases below. Fails loudly rather than returning an empty list, so a case that
 * produced no section cannot pass by asserting on nothing.
 */
function soleSectionBlocks(blocks: Block[]): Block[] {
  if (blocks.length !== 1 || blocks[0].type !== "section") {
    throw new Error(
      `expected exactly one section, got ${JSON.stringify(blocks.map((b) => b.type))}`,
    );
  }
  const section = blocks[0] as SectionBlock;
  if (section.children.length !== 1) {
    throw new Error(`expected one column, got ${section.children.length}`);
  }
  return section.children[0];
}

describe("convertHtmlTemplate — bare text at body level", () => {
  const html = `<!doctype html><html><body>Lead copy<h2>Heading</h2>Trailing copy</body></html>`;
  const { content, report } = convertHtmlTemplate(html);

  it("keeps the copy on either side of a heading", () => {
    const leaves = soleSectionBlocks(content.blocks);

    expect(leaves.map((block) => block.type)).toEqual([
      "paragraph",
      "title",
      "paragraph",
    ]);
    expect(
      leaves.map((block) => ("content" in block ? block.content : "")),
    ).toEqual(["<p>Lead copy</p>", "<p>Heading</p>", "<p>Trailing copy</p>"]);
  });

  it("names body as the source of each bare run", () => {
    expect(
      report.entries.map((entry) => [
        entry.sourceTag,
        entry.templaticalBlockType,
        entry.status,
      ]),
    ).toEqual([
      ["body", "paragraph", "converted"],
      ["h2", "title", "converted"],
      ["body", "paragraph", "converted"],
      ["body", "section", "converted"],
    ]);
    expect(report.warnings).toEqual([]);
  });

  it("groups consecutive inline nodes into one paragraph", () => {
    const { content: grouped } = convertHtmlTemplate(
      `<!doctype html><html><body>First <strong>bold</strong> last<h2>H</h2></body></html>`,
    );
    const leaves = soleSectionBlocks(grouped.blocks);

    expect(leaves.map((block) => block.type)).toEqual(["paragraph", "title"]);
    expect("content" in leaves[0] ? leaves[0].content : "").toBe(
      "<p>First <strong>bold</strong> last</p>",
    );
  });

  it("imports a body of nothing but copy, instead of reporting no content", () => {
    // The coarsest form of the defect: an element-only walk finds nothing in
    // this body, so the report claims the email has no convertible content —
    // a false statement about a template whose every word is visible.
    const { content, report } = convertHtmlTemplate("Just some copy");
    const leaves = soleSectionBlocks(content.blocks);

    expect(leaves.map((block) => block.type)).toEqual(["paragraph"]);
    expect("content" in leaves[0] ? leaves[0].content : "").toBe(
      "<p>Just some copy</p>",
    );
    expect(report.warnings).toEqual([]);
  });

  it("styles a bare run from the body's own declarations", () => {
    // Off the paragraph factory's defaults on both axes: `#1a1a1a` is the
    // colour `buildParagraph` treats as unset, and 16px is the size it drops.
    const { content: styled } = convertHtmlTemplate(
      `<!doctype html><html><body style="color: #0b5cff; font-size: 22px">Bare copy</body></html>`,
    );
    const leaves = soleSectionBlocks(styled.blocks);

    expect(leaves).toHaveLength(1);
    const paragraph = leaves[0];
    expect(paragraph.type).toBe("paragraph");
    const inner = "content" in paragraph ? String(paragraph.content) : "";
    expect(inner).toContain("font-size: 22px");
    expect(inner).toContain("color: #0b5cff");
    expect(inner).toContain("Bare copy");
  });
});

describe("convertHtmlTemplate — bare text inside a layout container", () => {
  const html = `<!doctype html><html><body>
    <div>Lead copy<table role="presentation"><tr><td><p>Cell copy</p></td></tr></table></div>
  </body></html>`;
  const { content, report } = convertHtmlTemplate(html);

  it("keeps the copy sitting before the container's table", () => {
    expect(content.blocks.map((block) => block.type)).toEqual([
      "section",
      "section",
    ]);

    const loose = (content.blocks[0] as SectionBlock).children[0];
    expect(loose.map((block) => block.type)).toEqual(["paragraph"]);
    expect("content" in loose[0] ? loose[0].content : "").toBe(
      "<p>Lead copy</p>",
    );

    const inner = (content.blocks[1] as SectionBlock).children[0];
    expect(inner.map((block) => block.type)).toEqual(["paragraph"]);
    expect("content" in inner[0] ? inner[0].content : "").toBe(
      "<p>Cell copy</p>",
    );
  });

  it("names the container as the source of the bare run", () => {
    expect(
      report.entries.map((entry) => [
        entry.sourceTag,
        entry.templaticalBlockType,
      ]),
    ).toEqual([
      ["div", "paragraph"],
      ["body", "section"],
      ["p", "paragraph"],
      ["tr", "section"],
    ]);
    expect(report.warnings).toEqual([]);
  });

  it("does not merge a run across the container boundary", () => {
    // Text outside the container and text inside it are different lines, so
    // each keeps its own block. A run shared across levels would splice
    // "Outside" and "Inside" into one paragraph.
    const { content: split } = convertHtmlTemplate(
      `<!doctype html><html><body>Outside<div>Inside<table role="presentation"><tr><td><p>Cell</p></td></tr></table></div></body></html>`,
    );
    const contents = JSON.stringify(split.blocks);

    expect(contents).toContain("<p>Outside</p>");
    expect(contents).toContain("<p>Inside</p>");
    expect(contents).not.toContain("OutsideInside");
  });
});

describe("convertHtmlTemplate — a plain anchor at body or container level", () => {
  it("keeps the href of an anchor that is a direct child of body", () => {
    const { content, report } = convertHtmlTemplate(
      `<!doctype html><html><body><a href="https://example.com/pricing">See pricing</a></body></html>`,
    );
    const leaves = soleSectionBlocks(content.blocks);

    expect(leaves.map((block) => block.type)).toEqual(["paragraph"]);
    expect("content" in leaves[0] ? leaves[0].content : "").toBe(
      '<p><a href="https://example.com/pricing">See pricing</a></p>',
    );
    expect(
      report.entries.map((entry) => [
        entry.sourceTag,
        entry.templaticalBlockType,
        entry.status,
      ]),
    ).toEqual([
      ["body", "paragraph", "converted"],
      ["body", "section", "converted"],
    ]);
    expect("note" in report.entries[0]).toBe(false);
  });

  it("keeps the href of an anchor that is a direct child of a container", () => {
    const { content } = convertHtmlTemplate(
      `<!doctype html><html><body><div><a href="https://example.com/docs">Read the docs</a><table role="presentation"><tr><td><p>Cell</p></td></tr></table></div></body></html>`,
    );
    const loose = (content.blocks[0] as SectionBlock).children[0];

    expect(loose.map((block) => block.type)).toEqual(["paragraph"]);
    expect("content" in loose[0] ? loose[0].content : "").toBe(
      '<p><a href="https://example.com/docs">Read the docs</a></p>',
    );
  });

  it("keeps a styled anchor at body level a button", () => {
    // The prose-anchor fold must not swallow a call to action: the same
    // `looksLikeButton` test the cell walk uses decides it.
    const { content, report } = convertHtmlTemplate(
      `<!doctype html><html><body><a href="https://example.com/buy" style="display: inline-block; background-color: #0b5cff; padding: 14px 28px; color: #ffffff">Buy now</a></body></html>`,
    );
    const leaves = soleSectionBlocks(content.blocks);

    expect(leaves.map((block) => block.type)).toEqual(["button"]);
    const button = leaves[0];
    expect(button.type === "button" && button.url).toBe(
      "https://example.com/buy",
    );
    expect(button.type === "button" && button.text).toBe("Buy now");
    expect(button.type === "button" && button.backgroundColor).toBe("#0b5cff");
    expect(
      report.entries.map((entry) => [
        entry.sourceTag,
        entry.templaticalBlockType,
      ]),
    ).toEqual([
      ["a", "button"],
      ["body", "section"],
    ]);
  });
});

describe("convertHtmlTemplate — what a bare-text walk must NOT create", () => {
  it("keeps warning that a body of whitespace alone has no content", () => {
    // The bare-text walk must not turn incidental markup into content: a
    // template whose body holds only whitespace, a comment, an `&nbsp;` or a
    // `<br>` still imports as nothing, and still says so.
    for (const body of [
      "   \n  ",
      "<!-- only a comment -->",
      "&nbsp;&nbsp;",
      "<br><br>",
    ]) {
      const { content, report } = convertHtmlTemplate(
        `<!doctype html><html><body>${body}</body></html>`,
      );
      expect(content.blocks).toEqual([]);
      expect(
        report.warnings.some((warning) =>
          warning.includes("No convertible content"),
        ),
      ).toBe(true);
    }
  });

  it("emits no paragraph for whitespace between two elements", () => {
    const { content, report } = convertHtmlTemplate(
      `<!doctype html><html><body><h2>A</h2>\n   \n<h2>B</h2></body></html>`,
    );
    const leaves = soleSectionBlocks(content.blocks);

    expect(leaves.map((block) => block.type)).toEqual(["title", "title"]);
    expect(report.entries.map((entry) => entry.templaticalBlockType)).toEqual([
      "title",
      "title",
      "section",
    ]);
  });

  it("does not let a comment split one line into two paragraphs", () => {
    const { content } = convertHtmlTemplate(
      `<!doctype html><html><body>One <!-- merge tag --> two<h2>H</h2></body></html>`,
    );
    const leaves = soleSectionBlocks(content.blocks);

    expect(leaves.map((block) => block.type)).toEqual(["paragraph", "title"]);
    expect("content" in leaves[0] ? leaves[0].content : "").toBe(
      "<p>One  two</p>",
    );
  });

  it("emits no paragraph for a comment carrying no text beside it", () => {
    const { content, report } = convertHtmlTemplate(
      `<!doctype html><html><body><!-- lonely --><h2>Only heading</h2></body></html>`,
    );
    const leaves = soleSectionBlocks(content.blocks);

    expect(leaves.map((block) => block.type)).toEqual(["title"]);
    expect(report.summary).toEqual({
      total: 2,
      converted: 2,
      approximated: 0,
      htmlFallback: 0,
      skipped: 0,
    });
  });

  it("still makes a body-level table a section, in source order around loose text", () => {
    const { content } = convertHtmlTemplate(
      `<!doctype html><html><body>Before<table role="presentation"><tr><td><p>Cell copy</p></td></tr></table>After</body></html>`,
    );

    expect(content.blocks.map((block) => block.type)).toEqual([
      "section",
      "section",
      "section",
    ]);
    expect(
      content.blocks.map((block) =>
        (block as SectionBlock).children[0].map((leaf) =>
          "content" in leaf ? leaf.content : leaf.type,
        ),
      ),
    ).toEqual([["<p>Before</p>"], ["<p>Cell copy</p>"], ["<p>After</p>"]]);
  });

  it("leaves a container holding only a table reading its real column count", () => {
    // The container descent stays gated on `declaresColumnsBelow`: relaxing it
    // shatters a section into one section per block wherever a single cell
    // holds one container per column.
    const { content } = convertHtmlTemplate(
      `<!doctype html><html><body><div><table role="presentation"><tr>
        <td width="300"><p>Left copy</p></td><td width="300"><p>Right copy</p></td>
      </tr></table></div></body></html>`,
    );

    expect(content.blocks).toHaveLength(1);
    const section = content.blocks[0] as SectionBlock;
    expect(section.type).toBe("section");
    expect(section.columns).toBe("2");
    expect(
      section.children.map((column) =>
        column.map((leaf) => ("content" in leaf ? leaf.content : leaf.type)),
      ),
    ).toEqual([["<p>Left copy</p>"], ["<p>Right copy</p>"]]);
  });
});

describe("convertHtmlTemplate — font stacks", () => {
  it("keeps the body's fallback stack as the template font", () => {
    const { content } = convertHtmlTemplate(
      '<html><body style="font-family:Montserrat, Trebuchet MS, sans-serif"><p>x</p></body></html>',
    );
    expect(content.settings.fontFamily).toBe(
      "Montserrat, Trebuchet MS, sans-serif",
    );
  });

  it("stores a built-in's own stack as the bare name", () => {
    const { content } = convertHtmlTemplate(
      '<html><body style="font-family:Georgia, serif"><p>x</p></body></html>',
    );
    expect(content.settings.fontFamily).toBe("Georgia");
  });
});

describe("convertHtmlTemplate — the page background", () => {
  it("reads the page colour out of a background shorthand", () => {
    const { content } = convertHtmlTemplate(
      '<html><body style="background:#eeeeee url(https://cdn.test/page.jpg) repeat">' +
        '<table role="presentation"><tr><td><p>Copy</p></td></tr></table></body></html>',
    );
    expect(content.settings.backgroundColor).toBe("#eeeeee");
  });

  it("drops the page's background image with a warning", () => {
    const { report } = convertHtmlTemplate(
      '<html><body background="https://cdn.test/page.jpg">' +
        '<table role="presentation"><tr><td><p>Copy</p></td></tr></table></body></html>',
    );
    expect(report.warnings).toContain(
      'The email background image "https://cdn.test/page.jpg" was dropped; Templatical has no email-level background image.',
    );
  });
});

describe("convertHtmlTemplate — a stylesheet rule's data-URI background image", () => {
  it("imports the image and the colour the rule sets", () => {
    const { content } = convertHtmlTemplate(
      "<html><head><style>" +
        ".hero{background-image:url(data:image/png;base64,AAAA);background-color:#123456}" +
        "</style></head><body>" +
        '<table class="hero" role="presentation"><tr><td><p>Copy</p></td></tr></table>' +
        "</body></html>",
    );
    const section = content.blocks[0];
    if (section.type !== "section") throw new Error("expected section block");
    expect(section.styles.backgroundColor).toBe("#123456");
    expect(section.backgroundImage?.url).toBe("data:image/png;base64,AAAA");
  });
});

describe("convertHtmlTemplate — <hr> that draws nothing", () => {
  const SKIPPED = {
    sourceTag: "hr",
    templaticalBlockType: null,
    status: "skipped",
    note: "The divider draws no line and takes no space.",
  };

  // The three walks that convert an element: the body, a cell, and a wrapper
  // that also holds a table.
  it("skips one that takes no space, at the top level, in a cell and beside a table", () => {
    for (const html of [
      '<html><body><p>Above</p><hr style="border:0;margin:0"><p>Below</p></body></html>',
      '<html><body><table width="600"><tr><td><p>Above</p><hr style="border:0;margin:0"><p>Below</p></td></tr></table></body></html>',
      '<html><body><div><p>Above</p><hr style="border:0;margin:0"><table width="600"><tr><td><p>In</p></td></tr></table></div></body></html>',
    ]) {
      const { content, report } = convertHtmlTemplate(html);
      expect(findBlock(content.blocks, "divider")).toBeUndefined();
      expect(findBlock(content.blocks, "spacer")).toBeUndefined();
      expect(report.entries.filter((e) => e.sourceTag === "hr")).toEqual([
        SKIPPED,
      ]);
    }
  });

  it("imports one drawn by its background as a line, in a cell", () => {
    const { content } = convertHtmlTemplate(
      '<html><body><table width="600"><tr><td><p>Above</p><hr style="border:0;height:1px;background:#cccccc"><p>Below</p></td></tr></table></body></html>',
    );
    const divider = findBlock(content.blocks, "divider");
    expect([divider?.thickness, divider?.color]).toEqual([1, "#cccccc"]);
  });
});

describe("convertHtmlTemplate — zero-width images", () => {
  const doc = (inner: string) =>
    `<html><body><table width="600"><tr><td>${inner}</td></tr></table></body></html>`;
  const zero =
    '<img src="https://example.com/zero.png" style="width:300px;max-width:0" />';

  it("keeps a painted cell as a button beside an image that rounds to zero", () => {
    const { content, report } = convertHtmlTemplate(
      '<html><body><table width="600"><tr>' +
        '<td style="background:#0b7285;padding:14px">' +
        '<img src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" style="width:300px;max-width:0.01%">' +
        '<a href="https://shop.test/buy">Buy</a>' +
        "</td></tr></table></body></html>",
    );
    expect(findBlock(content.blocks, "button")?.url).toBe(
      "https://shop.test/buy",
    );
    expect(findBlock(content.blocks, "image")).toBeUndefined();
    expect(
      findBlock(content.blocks, "section")?.styles.backgroundColor,
    ).toBeUndefined();
    expect(
      report.entries.find((entry) => entry.sourceTag === "td")
        ?.templaticalBlockType,
    ).toBe("button");
  });

  it("measures a button cell's image inside the cell padding and reports it skipped", () => {
    const { content, report } = convertHtmlTemplate(
      '<html><body><table width="600"><tr>' +
        '<td style="background:#0b7285;padding:0 14px">' +
        '<img src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" style="width:300px;max-width:0.085%">' +
        '<a href="https://shop.test/buy">Buy</a>' +
        "</td></tr></table></body></html>",
    );
    expect(findBlock(content.blocks, "button")?.url).toBe(
      "https://shop.test/buy",
    );
    expect(findBlock(content.blocks, "image")).toBeUndefined();
    expect(
      findBlock(content.blocks, "section")?.styles.backgroundColor,
    ).toBeUndefined();
    expect(
      report.entries.map((entry) => [entry.sourceTag, entry.status]),
    ).toEqual([
      ["img", "skipped"],
      ["td", "converted"],
      ["tr", "converted"],
    ]);

    const after = convertHtmlTemplate(
      '<html><body><table width="600"><tr>' +
        '<td style="background:#0b7285;padding:0 14px">' +
        '<a href="https://shop.test/buy">Buy</a>' +
        '<img src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" style="width:300px;max-width:0.085%">' +
        "</td></tr></table></body></html>",
    );
    expect(findBlock(after.content.blocks, "button")?.url).toBe(
      "https://shop.test/buy",
    );
    expect(
      after.report.entries.map((entry) => [entry.sourceTag, entry.status]),
    ).toEqual([
      ["td", "converted"],
      ["img", "skipped"],
      ["tr", "converted"],
    ]);
  });

  it.each(["0", "0%"])(
    "skips an image whose width attribute %s draws nothing",
    (width) => {
      const { content, report } = convertHtmlTemplate(
        doc(
          `<p>Before</p><img src="https://example.com/zero.png" width="${width}" /><p>After</p>`,
        ),
      );
      expect(JSON.stringify(content.blocks)).not.toContain("zero.png");
      expect(report.entries.filter((e) => e.status === "skipped")).toEqual([
        {
          sourceTag: "img",
          templaticalBlockType: null,
          status: "skipped",
          note: `The image's width ${width === "0" ? "0px" : "0%"} draws nothing in its column.`,
        },
      ]);
    },
  );

  it.each([
    'style="width:0%;min-width:100px"',
    'width="0%" style="min-width:100px"',
  ])("imports a zero width a min-width lifts (%s) at the minimum", (attrs) => {
    const { content, report } = convertHtmlTemplate(
      doc(`<img src="https://example.com/lifted.png" ${attrs} />`),
    );
    expect(findBlock(content.blocks, "image")?.width).toBe(100);
    expect(report.entries.find((e) => e.sourceTag === "img")).toEqual({
      sourceTag: "img",
      templaticalBlockType: "image",
      status: "approximated",
      note: "Image width 0% raised by min-width 100px; imported as 100px, which keeps its size on a phone.",
    });
  });

  it("uses valid zero CSS width before the width attribute when min-width lifts it", () => {
    const lifted = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/lifted.png" width="300" style="width:0px;min-width:100px" />',
      ),
    );
    expect(findBlock(lifted.content.blocks, "image")?.width).toBe(100);
    expect(
      lifted.report.entries.find((entry) => entry.sourceTag === "img"),
    ).toEqual({
      sourceTag: "img",
      templaticalBlockType: "image",
      status: "approximated",
      note: "Image width 0px raised by min-width 100px; imported as 100px, which keeps its size on a phone.",
    });

    const hidden = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/hidden.png" width="300" style="width:0px" />',
      ),
    );
    expect(findBlock(hidden.content.blocks, "image")).toBeUndefined();
    expect(
      hidden.report.entries.find((entry) => entry.sourceTag === "img"),
    ).toMatchObject({
      status: "skipped",
      note: "The image's width 0px draws nothing in its column.",
    });
  });

  it("falls back to a zero width attribute only when CSS width is invalid", () => {
    const hidden = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/hidden.png" width="0" style="width:bogus" />',
      ),
    );
    expect(findBlock(hidden.content.blocks, "image")).toBeUndefined();
    expect(
      hidden.report.entries.find((entry) => entry.sourceTag === "img"),
    ).toMatchObject({
      status: "skipped",
      note: "The image's width 0px draws nothing in its column.",
    });

    const visible = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/visible.png" width="0" style="width:120px" />',
      ),
    );
    expect(findBlock(visible.content.blocks, "image")?.width).toBe(120);
    expect(
      visible.report.entries.find((entry) => entry.sourceTag === "img")?.status,
    ).toBe("converted");
  });

  it("reports a 150% width as approximated and resolves a mixed link's 50% image", () => {
    const wide = convertHtmlTemplate(
      doc('<img src="https://example.com/wide.png" style="width:150%" />'),
    );
    expect(findBlock(wide.content.blocks, "image")?.width).toBe("full");
    expect(
      wide.report.entries.find((entry) => entry.sourceTag === "img"),
    ).toMatchObject({
      status: "approximated",
      note: "Image width 150% exceeds its 600px padded room; imported as full width.",
    });

    const mixed = convertHtmlTemplate(
      doc(
        '<a href="https://x.test"><img src="https://example.com/half.png" style="width:50%" />Text</a>',
      ),
    );
    expect(findBlock(mixed.content.blocks, "image")?.width).toBe(300);
    expect(
      mixed.report.entries.find((entry) => entry.sourceTag === "a"),
    ).toMatchObject({
      status: "approximated",
      note: "Image width 50% imported as 300px, which keeps its size on a phone.",
    });
  });

  it("keeps an image whose width attribute is a positive number", () => {
    const { content } = convertHtmlTemplate(
      doc('<img src="https://example.com/kept.png" width="50" />'),
    );
    expect(findBlock(content.blocks, "image")?.width).toBe(50);
  });

  it("skips a link whose only image draws at no width", () => {
    const { content, report } = convertHtmlTemplate(
      doc(`<p>Before</p><a href="https://example.com">${zero}</a><p>After</p>`),
    );
    const json = JSON.stringify(content.blocks);
    expect(json).not.toContain("zero.png");
    expect(json).toContain("Before");
    expect(json).toContain("After");
    expect(report.entries.filter((e) => e.status === "skipped")).toEqual([
      {
        sourceTag: "img",
        templaticalBlockType: null,
        status: "skipped",
        note: "The image's max-width of zero draws nothing.",
      },
    ]);
  });

  it("reads a zero length in any unit as zero", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<a href="/"><img src="https://example.com/zero.png" style="width:300px;max-width:0em;min-width:0rem" /></a><p>After</p>',
      ),
    );
    expect(JSON.stringify(content.blocks)).not.toContain("zero.png");
    expect(report.entries.filter((e) => e.status === "skipped")).toEqual([
      {
        sourceTag: "img",
        templaticalBlockType: null,
        status: "skipped",
        note: "The image's max-width of zero draws nothing.",
      },
    ]);
  });

  it("ignores a nonzero unitless maximum and keeps a drawn image", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/seen.png" style="width:300px;max-width:0.1" />',
      ),
    );
    expect(findBlock(content.blocks, "image")?.width).toBe(300);
    expect(report.entries.find((entry) => entry.sourceTag === "img")).toEqual({
      sourceTag: "img",
      templaticalBlockType: "image",
      status: "converted",
    });
  });

  it("keeps a valid fractional pixel maximum as a zero-width image", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/tiny.png" style="width:300px;max-width:0.1px" />',
      ),
    );
    expect(findBlock(content.blocks, "image")).toBeUndefined();
    expect(
      report.entries.find((entry) => entry.sourceTag === "img")?.status,
    ).toBe("skipped");
  });

  it("ignores a negative min-width when a zero maximum hides the image", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/zero.png" style="width:300px;max-width:0;min-width:-1px" />',
      ),
    );
    expect(findBlock(content.blocks, "image")).toBeUndefined();
    expect(report.entries.find((entry) => entry.sourceTag === "img")).toEqual({
      sourceTag: "img",
      templaticalBlockType: null,
      status: "skipped",
      note: "The image's max-width of zero draws nothing.",
    });
  });

  it("ignores malformed minimum widths while preserving unresolved lengths", () => {
    for (const minimum of ["bogus", "1s", "0.1", "none"]) {
      const { content, report } = convertHtmlTemplate(
        doc(
          `<img src="https://example.com/zero.png" style="width:300px;max-width:0;min-width:${minimum}" />`,
        ),
      );
      expect(findBlock(content.blocks, "image")).toBeUndefined();
      expect(
        report.entries.find((entry) => entry.sourceTag === "img")?.status,
      ).toBe("skipped");
    }
    for (const minimum of ["2em", "min-content", "calc(20px + 2em)"]) {
      const unresolved = convertHtmlTemplate(
        doc(
          `<img src="https://example.com/seen.png" style="width:300px;max-width:0;min-width:${minimum}" />`,
        ),
      );
      expect(findBlock(unresolved.content.blocks, "image")?.width).toBe(300);
    }
  });

  it("lets an automatic minimum stay at zero under a zero maximum in a table cell", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<table role="presentation"><tr><td><img src="https://example.com/auto.png" style="width:300px;max-width:0;min-width:auto" /></td></tr></table>',
      ),
    );
    expect(findBlock(content.blocks, "image")).toBeUndefined();
    expect(report.entries.find((entry) => entry.sourceTag === "img")).toEqual({
      sourceTag: "img",
      templaticalBlockType: null,
      status: "skipped",
      note: "The image's max-width of zero draws nothing.",
    });
  });

  it("skips an image whose percentage max-width rounds to zero in its column", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<p>Before</p><img src="https://example.com/tiny.png" style="width:300px;max-width:0.01%" /><p>After</p>',
      ),
    );
    expect(JSON.stringify(content.blocks)).not.toContain("tiny.png");
    expect(report.entries.filter((e) => e.status === "skipped")).toEqual([
      {
        sourceTag: "img",
        templaticalBlockType: null,
        status: "skipped",
        note: "The image's max-width 0.01% draws nothing in its column.",
      },
    ]);
  });

  it("drops a linked image whose max-width rounds to zero and keeps the link text", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<p>Before</p><a href="https://example.com/shop"><img src="https://example.com/tiny.png" style="width:300px;max-width:0.01%" />Shop now</a>',
      ),
    );
    const json = JSON.stringify(content.blocks);
    expect(json).not.toContain("tiny.png");
    expect(json).toContain(
      '<a href=\\"https://example.com/shop\\">Shop now</a>',
    );
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "paragraph"),
    ).toContainEqual(
      expect.objectContaining({
        templaticalBlockType: "paragraph",
        status: "approximated",
        note: "Dropped an image in the link that its max-width 0.01% draws at no width in the column.",
      }),
    );
  });

  it("names an image's own width when it drops it from a link with text", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<a href="https://example.com/shop"><img src="https://example.com/tiny.png" width="300" style="width:0.01%" />Shop now</a>',
      ),
    );
    expect(JSON.stringify(content.blocks)).not.toContain("tiny.png");
    expect(report.entries.map((e) => e.note)).toContain(
      "Dropped an image in the link that its width 0.01% draws at no width in the column.",
    );
  });

  it("counts border-box padding inside the declared height", () => {
    const height = (style: string) => {
      const { content } = convertHtmlTemplate(
        doc(`<p>Before</p><img src="x.png" style="${style}" /><p>After</p>`),
      );
      return /"type":"spacer","height":(\d+)/.exec(
        JSON.stringify(content.blocks),
      )?.[1];
    };
    expect(
      height("max-width:0;height:40px;box-sizing:border-box;padding:10px 0"),
    ).toBe("40");
    expect(height("max-width:0;height:40px;padding:10px 0")).toBe("60");
  });

  it("keeps an image whose percentage cap is wide before its own padding", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<p>Before</p><img src="https://example.com/seen.png" style="width:100px;max-width:50%;padding:0 300px" /><p>After</p>',
      ),
    );
    expect(JSON.stringify(content.blocks)).toContain("seen.png");
    const entry = report.entries.find((e) => e.sourceTag === "img");
    expect(entry?.status).toBe("approximated");
    expect(entry?.note).toContain(
      "Image side padding 600px leaves no room in its 600px column",
    );
    expect(entry?.note).not.toContain("draws it at zero width");
  });

  it("names the max-width of several dropped linked images in their column", () => {
    const tiny =
      '<img src="https://example.com/tiny.png" style="width:300px;max-width:0.01%" />';
    const { report } = convertHtmlTemplate(
      doc(`<a href="https://example.com/shop">${tiny}${tiny}Shop now</a>`),
    );
    expect(report.entries.map((e) => e.note)).toContain(
      "Dropped 2 images in the link that their max-width 0.01% draws at no width in the column.",
    );
  });

  it("imports nothing for an empty paragraph beside a table in a container", () => {
    const { content, report } = convertHtmlTemplate(
      "<html><body><div><p></p><table><tr><td>Cell</td></tr></table></div></body></html>",
    );
    expect(JSON.stringify(content.blocks)).toContain("Cell");
    expect(report.entries.some((e) => e.sourceTag === "p")).toBe(false);
  });

  it("skips or spaces an image whose own width rounds to zero", () => {
    const skipped = convertHtmlTemplate(
      doc(
        '<p>Before</p><img src="https://example.com/tiny.png" width="300" style="width:0.01%;min-width:0.1px" /><p>After</p>',
      ),
    );
    expect(JSON.stringify(skipped.content.blocks)).not.toContain("tiny.png");
    expect(
      skipped.report.entries.filter((e) => e.status === "skipped"),
    ).toEqual([
      {
        sourceTag: "img",
        templaticalBlockType: null,
        status: "skipped",
        note: "The image's width 0.01% draws nothing in its column.",
      },
    ]);

    const spaced = convertHtmlTemplate(
      doc(
        '<p>Before</p><img src="https://example.com/tiny.png" width="300" style="width:0.01%;min-width:0.1px;height:40px" /><p>After</p>',
      ),
    );
    const json = JSON.stringify(spaced.content.blocks);
    expect(json).not.toContain("tiny.png");
    expect(json).toContain('"type":"spacer","height":40');
    expect(spaced.report.entries).toContainEqual({
      sourceTag: "img",
      templaticalBlockType: "spacer",
      status: "approximated",
      note: "The image's width 0.01% draws it at no width; its 40px height imported as a spacer.",
    });
  });

  it("counts an undrawn image's vertical padding in its spacer", () => {
    const height = (style: string) => {
      const { content } = convertHtmlTemplate(
        doc(`<p>Before</p><img src="x.png" style="${style}" /><p>After</p>`),
      );
      const json = JSON.stringify(content.blocks);
      return /"type":"spacer","height":(\d+)/.exec(json)?.[1];
    };
    expect(
      height("max-width:0;height:40px;padding-top:10px;padding-bottom:10px"),
    ).toBe("60");
    expect(height("max-width:0;height:40px")).toBe("40");
  });

  it("keeps the height of an image whose max-width rounds to zero as a spacer", () => {
    const { content } = convertHtmlTemplate(
      doc(
        '<p>Before</p><img src="https://example.com/tiny.png" style="width:300px;height:40px;max-width:0.01%" /><p>After</p>',
      ),
    );
    const json = JSON.stringify(content.blocks);
    expect(json).not.toContain("tiny.png");
    expect(json).toContain('"type":"spacer","height":40');
  });

  it("keeps an image whose zero max-width uses a non-length unit", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/seen.png" style="width:300px;max-width:0s" />',
      ),
    );
    expect(JSON.stringify(content.blocks)).toContain("seen.png");
    expect(report.entries.some((e) => e.status === "skipped")).toBe(false);
  });

  it("applies max-height and min-height to a zero-width image's spacer", () => {
    const capped = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/z.png" style="display:block;width:300px;max-width:0;height:40px;max-height:0" />',
      ),
    );
    expect(JSON.stringify(capped.content.blocks)).not.toContain('"spacer"');
    expect(capped.report.entries.map((e) => e.status)).toContain("skipped");
    const raised = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/z.png" style="width:300px;max-width:0;height:10px;min-height:30px;max-height:20px" />',
      ),
    );
    expect(JSON.stringify(raised.content.blocks)).toContain(
      '"type":"spacer","height":30',
    );
  });

  it("applies signed and unsigned pixel height caps to a zero-width spacer", () => {
    for (const [maximum, expected] of [
      ["max-height:+10px", 10],
      ["max-height:10px", 10],
      ["", 40],
    ] as const) {
      const { content, report } = convertHtmlTemplate(
        doc(
          `<img src="https://example.com/zero.png" style="width:300px;max-width:0;height:40px;${maximum}" />`,
        ),
      );
      expect(findBlock(content.blocks, "spacer")?.height).toBe(expected);
      expect(
        report.entries.find((entry) => entry.sourceTag === "img")?.note,
      ).toBe(
        `The image's max-width of zero draws it at no width; its ${expected}px height imported as a spacer.`,
      );
    }
  });

  it("keeps the height a zero-width image takes as a spacer", () => {
    for (const html of [
      '<img src="https://example.com/z.png" style="display:block;width:300px;height:40px;max-width:0" />',
      '<a href="/"><img src="https://example.com/z.png" height="40" style="width:300px;max-width:0" /></a>',
      '<a href="/"><img src="https://example.com/z.png" style="height:40px;max-width:0" />Shop now</a>',
    ]) {
      const { content, report } = convertHtmlTemplate(doc(html));
      const json = JSON.stringify(content.blocks);
      expect(json).not.toContain("z.png");
      expect(json).toContain('"type":"spacer","height":40');
      expect(report.entries).toContainEqual(
        expect.objectContaining({
          templaticalBlockType: "spacer",
          status: "approximated",
          note: "The image's max-width of zero draws it at no width; its 40px height imported as a spacer.",
        }),
      );
    }
  });

  it("uses the height attribute when an invalid CSS height cannot override it", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/z.png" height="40" style="display:block;max-width:0;height:bogus" />',
      ),
    );
    expect(findBlock(content.blocks, "spacer")?.height).toBe(40);
    expect(findBlock(content.blocks, "image")).toBeUndefined();
    expect(report.entries.find((entry) => entry.sourceTag === "img")).toEqual({
      sourceTag: "img",
      templaticalBlockType: "spacer",
      status: "approximated",
      note: "The image's max-width of zero draws it at no width; its 40px height imported as a spacer.",
    });
  });

  it("preserves a zero-width image's painted border height as a spacer and reports lost paint", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/frame.png" style="display:block;width:0;height:0;border:4px solid #000" />',
      ),
    );
    expect(findBlock(content.blocks, "spacer")?.height).toBe(8);
    expect(findBlock(content.blocks, "image")).toBeUndefined();
    expect(report.entries.find((entry) => entry.sourceTag === "img")).toEqual({
      sourceTag: "img",
      templaticalBlockType: "spacer",
      status: "approximated",
      note: "The image's width 0 draws it at no width; its 8px height imported as a spacer. The image's painted border was dropped.",
    });
  });

  it("includes vertical image margins in bare and linked zero-width spacers", () => {
    for (const [html, sourceTag] of [
      [
        '<img src="https://example.com/z.png" style="width:300px;max-width:0;height:40px;margin:10px 0" />',
        "img",
      ],
      [
        '<a href="/"><img src="https://example.com/z.png" style="width:300px;max-width:0;height:40px;margin:10px 0" /></a>',
        "a",
      ],
    ] as const) {
      const { content, report } = convertHtmlTemplate(doc(html));
      expect(findBlock(content.blocks, "spacer")?.height).toBe(60);
      expect(
        report.entries.find((entry) => entry.sourceTag === sourceTag),
      ).toEqual({
        sourceTag,
        templaticalBlockType: "spacer",
        status: "approximated",
        note: "The image's max-width of zero draws it at no width; its 60px height imported as a spacer.",
      });
    }
    const plain = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/z.png" style="max-width:0;height:40px" />',
      ),
    );
    expect(findBlock(plain.content.blocks, "spacer")?.height).toBe(40);
    const negative = convertHtmlTemplate(
      doc(
        '<img src="https://example.com/z.png" style="max-width:0;height:40px;margin:10px 0;margin-top:-50px" />',
      ),
    );
    expect(findBlock(negative.content.blocks, "spacer")).toBeUndefined();
    expect(
      negative.report.entries.find((entry) => entry.sourceTag === "img")
        ?.status,
    ).toBe("skipped");
  });

  it("keeps the other image of a two-image link", () => {
    const { content, report } = convertHtmlTemplate(
      doc(
        `<a href="https://example.com">${zero}<img src="https://example.com/kept.png" width="200" /></a>`,
      ),
    );
    expect(JSON.stringify(content.blocks)).not.toContain("zero.png");
    expect(findBlock(content.blocks, "image")).toMatchObject({
      src: "https://example.com/kept.png",
      linkUrl: "https://example.com",
    });
    expect(report.entries.map((e) => [e.sourceTag, e.status])).toContainEqual([
      "img",
      "skipped",
    ]);
  });

  it("keeps an inline zero-width image in paragraph markup with its style", () => {
    const { content } = convertHtmlTemplate(
      doc(
        `<p>Intro <a href="https://example.com/shop">${zero}Shop now</a></p>`,
      ),
    );
    // Rich text keeps the image's own style, so it still draws at no width.
    expect(JSON.stringify(content.blocks)).toContain(
      'style=\\"width:300px;max-width:0\\"',
    );
  });

  it("counts every zero-width image dropped from a link with text", () => {
    const { report } = convertHtmlTemplate(
      doc(`<a href="https://example.com/shop">${zero}${zero}Shop now</a>`),
    );
    expect(report.entries.map((e) => e.note)).toContain(
      "Dropped 2 images in the link that a max-width of zero draws at no width.",
    );
  });

  it("keeps a link's text when its image draws at no width", () => {
    const { content, report } = convertHtmlTemplate(
      doc(`<a href="https://example.com/shop">${zero}Shop now</a>`),
    );
    const json = JSON.stringify(content.blocks);
    expect(json).not.toContain("zero.png");
    expect(json).toContain(
      '<a href=\\"https://example.com/shop\\">Shop now</a>',
    );
    expect(
      report.entries.some(
        (e) =>
          e.status === "approximated" &&
          e.note ===
            "Dropped an image in the link that a max-width of zero draws at no width.",
      ),
    ).toBe(true);
  });

  it("skips an image a zero max-width draws at no width, and keeps its neighbours", () => {
    const { content, report } = convertHtmlTemplate(
      '<html><body><table width="600"><tr><td><p>Before</p><img src="https://example.com/a.png" style="width:300px;max-width:0" /><p>After</p></td></tr></table></body></html>',
    );
    const json = JSON.stringify(content.blocks);
    expect(json).not.toContain("a.png");
    expect(json).toContain("Before");
    expect(json).toContain("After");
    expect(report.entries.filter((entry) => entry.sourceTag === "img")).toEqual(
      [
        {
          sourceTag: "img",
          templaticalBlockType: null,
          status: "skipped",
          note: "The image's max-width of zero draws nothing.",
        },
      ],
    );
  });
});

describe("partly transparent colours", () => {
  const html = `<html><body style="background-color: rgba(0, 0, 0, 0.5)">
<table width="600" style="background-color: rgba(10, 20, 30, 0.25)"><tr><td>
<h1 style="color: rgba(255, 0, 0, 0.5)">Hi</h1>
<p style="color: rgba(255, 0, 0, 0.5)">Para</p>
<hr style="border: 0; border-top: 2px solid rgba(0, 0, 255, 0.4)">
<a href="https://example.test" style="background-color: rgba(0, 128, 0, 0.5); color: rgba(255, 255, 255, 0.8); padding: 10px">Go</a>
</td></tr></table></body></html>`;

  it("keeps an rgba() alpha between 0 and 1 on text, backgrounds and borders", () => {
    const { content, report } = convertHtmlTemplate(html);
    expect(content.settings.backgroundColor).toBe("rgba(0, 0, 0, 0.5)");
    expect(findBlock(content.blocks, "section")?.styles.backgroundColor).toBe(
      "rgba(10, 20, 30, 0.25)",
    );
    expect(findBlock(content.blocks, "title")?.color).toBe(
      "rgba(255, 0, 0, 0.5)",
    );
    expect(findBlock(content.blocks, "paragraph")?.content).toBe(
      '<p><span style="color: rgba(255, 0, 0, 0.5)">Para</span></p>',
    );
    expect(findBlock(content.blocks, "divider")?.color).toBe(
      "rgba(0, 0, 255, 0.4)",
    );
    const button = findBlock(content.blocks, "button");
    expect(button?.backgroundColor).toBe("rgba(0, 128, 0, 0.5)");
    expect(button?.textColor).toBe("rgba(255, 255, 255, 0.8)");
    for (const type of ["title", "paragraph", "divider", "button"]) {
      expect(
        report.entries.find((e) => e.templaticalBlockType === type)?.status,
      ).toBe("converted");
    }
  });

  it("reads an rgba() alpha of 0 as unset and of 1 as hex", () => {
    const { content } = convertHtmlTemplate(
      `<html><body><table width="600"><tr><td>
<h1 style="color: rgba(255, 0, 0, 0)">Hi</h1>
<h2 style="color: rgba(255, 0, 0, 1)">Hey</h2>
</td></tr></table></body></html>`,
    );
    const titles: (string | undefined)[] = [];
    const walk = (blocks: Block[]) => {
      for (const block of blocks) {
        if (block.type === "title") titles.push(block.color);
        if (block.type === "section")
          (block as SectionBlock).children.forEach(walk);
      }
    };
    walk(content.blocks);
    expect(titles).toEqual(["#1a1a1a", "#ff0000"]);
  });
});

it("codes invalid import-html source input", () => {
  let refusal: unknown;
  try {
    convertHtmlTemplate(42 as never);
  } catch (error) {
    refusal = error;
  }
  expect(refusal).toBeInstanceOf(SdkError);
  expect(refusal).toMatchObject({ code: "invalid_source" });
});
