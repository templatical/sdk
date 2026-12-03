import { elementIdIssues } from "@templatical/types";
import { describe, expect, it } from "vitest";
import { convertStripoTemplate } from "../converter";
import type { Block, SectionBlock, SocialIconsBlock } from "@templatical/types";

function sections(blocks: Block[]): SectionBlock[] {
  return blocks.filter((b): b is SectionBlock => b.type === "section");
}

/** One floated column. Widths may sit on the `es-left` / `es-right` table or its cell. */
function floatedColumn(
  copy: string,
  width: {
    table?: string;
    tableStyle?: string;
    cell?: string;
    cellStyle?: string;
    side?: "es-left" | "es-right";
  } = {},
): string {
  const side = width.side ?? "es-left";
  const align = side === "es-right" ? "right" : "left";
  const tableWidth = width.table ? ` width="${width.table}"` : "";
  const tableStyle = width.tableStyle ? ` style="${width.tableStyle}"` : "";
  const cellWidth = width.cell ? ` width="${width.cell}"` : "";
  const cellStyle = width.cellStyle ? ` style="${width.cellStyle}"` : "";
  return `<table class="${side}" align="${align}"${tableWidth}${tableStyle}><tr><td${cellWidth}${cellStyle}><p>${copy}</p></td></tr></table>`;
}

function floatedRow(columns: string): string {
  return `<!DOCTYPE html><html><body>
<table class="es-wrapper"><tr><td>
<table class="es-content"><tr><td>
${columns}
</td></tr></table>
</td></tr></table>
</body></html>`;
}

function socialTable(cells: string): string {
  return `<!DOCTYPE html>
<html><body>
<table class="es-content-body">
  <tr><td>
    <table class="es-social">
      <tr>${cells}</tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

function iconCell(href: string, img: string): string {
  return `<td><a href="${href}">${img}</a></td>`;
}

function socialBlocks(blocks: Block[]): SocialIconsBlock[] {
  return blocks
    .flatMap((b) => (b.type === "section" ? b.children.flat() : [b]))
    .filter((b): b is SocialIconsBlock => b.type === "social");
}

function socialEntry(
  report: ReturnType<typeof convertStripoTemplate>["report"],
) {
  const entry = report.entries.find((e) => e.sourceTag === "es-social");
  if (!entry) throw new Error("missing es-social entry");
  return entry;
}

const threeCol = `<!DOCTYPE html>
<html><body>
<table class="es-wrapper">
  <tr><td>
    <table class="es-content">
      <tr>
        <td>
          <table class="es-left" align="left">
            <tr><td>
              <img src="https://example.com/alpha.png" alt="Alpha gem" width="180">
              <p>Alpha gem copy</p>
              <a class="es-button" href="https://example.com/a">Buy Alpha</a>
            </td></tr>
          </table>
          <table class="es-left" align="left">
            <tr><td>
              <img src="https://example.com/beta.png" alt="Beta gem" width="180">
              <p>Beta gem copy</p>
              <a class="es-button" href="https://example.com/b">Buy Beta</a>
            </td></tr>
          </table>
          <table class="es-right" align="right">
            <tr><td>
              <img src="https://example.com/gamma.png" alt="Gamma gem" width="180">
              <p>Gamma gem copy</p>
              <a class="es-button" href="https://example.com/c">Buy Gamma</a>
            </td></tr>
          </table>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body></html>`;

const headerContentFooter = `<!DOCTYPE html>
<html><body>
<table class="es-wrapper">
  <tr><td>
    <table class="es-header" style="background-color:transparent"><tr><td>
      <table class="es-header-body" bgcolor="#ffffff" style="background-color:#E5FBF6"><tr><td><p>Header Widget Brand</p></td></tr></table>
    </td></tr></table>
    <table class="es-content"><tr><td><p>Body Widget Story</p></td></tr></table>
    <table class="es-footer"><tr><td><p>Footer Widget Legal</p></td></tr></table>
  </td></tr>
</table>
</body></html>`;

const styledButton = `<!DOCTYPE html>
<html><body>
<table class="es-content">
  <tr><td>
    <span class="es-button-border" style="background:#113F37;border-radius:30px">
      <a class="es-button" href="https://example.com/reset" style="color:#FFFFFF;background:#113F37;border-radius:30px">Reset password</a>
    </span>
  </td></tr>
</table>
</body></html>`;

const navMenu = `<!DOCTYPE html>
<html><body>
<table class="es-content-body">
  <tr><td>
    <table class="es-menu">
      <tr>
        <td><a href="https://example.com/home">Home Link</a></td>
        <td><a href="https://example.com/shop">Shop Link</a></td>
        <td><a href="https://example.com/about">About Link</a></td>
        <td><a href="https://example.com/contact">Contact Link</a></td>
      </tr>
    </table>
  </td></tr>
</table>
</body></html>`;

const oneItemMenu = `<!DOCTYPE html>
<html><body>
<table class="es-content-body">
  <tr><td>
    <table class="es-menu">
      <tr>
        <td width="100%"><a href="https://example.com/step">Enter a new password</a></td>
      </tr>
    </table>
  </td></tr>
</table>
</body></html>`;

const social = `<!DOCTYPE html>
<html><body>
<table class="es-content-body">
  <tr><td>
    <table class="es-social">
      <tr>
        <td><a href="https://facebook.com/brand"><img title="Facebook" src="https://cdn.example/facebook.png" alt="Fb"></a></td>
        <td><a href="https://x.com/brand"><img title="X" src="https://cdn.example/x-logo.png" alt="X"></a></td>
      </tr>
    </table>
  </td></tr>
</table>
</body></html>`;

describe("compiled pipeline", () => {
  it.each([
    [
      "on the table",
      '<table class="es-hidden"><tr><td><p>Secret</p></td></tr></table>',
    ],
    [
      "on an ancestor",
      '<div class="esd-hidden"><table><tr><td><p>Secret</p></td></tr></table></div>',
    ],
  ])("ignores a bodyless cell stripe's nested table hidden %s", (_, nested) => {
    const html = `<html><body><table class="es-wrapper"><tr><td class="es-content"> ${nested}</td></tr></table></body></html>`;
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)).toEqual([]);
    expect(
      report.entries.filter(
        (entry) => entry.templaticalBlockType === "section",
      ),
    ).toEqual([]);
  });

  it("takes a visible nested table after a hidden one", () => {
    const html = `<html><body><table class="es-wrapper"><tr><td class="es-content"><div><table class="es-hidden"><tr><td><p>Secret</p></td></tr></table><table><tr><td><p>Visible</p></td></tr></table></div></td></tr></table></body></html>`;
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)).toHaveLength(1);
    expect(JSON.stringify(content.blocks)).toContain("Visible");
    expect(JSON.stringify(content.blocks)).not.toContain("Secret");
    expect(
      report.entries.filter(
        (entry) => entry.templaticalBlockType === "section",
      ),
    ).toEqual([
      expect.objectContaining({ sourceTag: "es-content", status: "converted" }),
    ]);
  });
  it("maps header/content/footer stripes to three sections", () => {
    const { content } = convertStripoTemplate(headerContentFooter);
    const secs = sections(content.blocks);
    expect(secs).toHaveLength(3);
    expect(secs.map((s) => s.columns)).toEqual(["1", "1", "1"]);
    expect(JSON.stringify(secs[0])).toContain("Header Widget Brand");
    expect(JSON.stringify(secs[1])).toContain("Body Widget Story");
    expect(JSON.stringify(secs[2])).toContain("Footer Widget Legal");
    expect(secs[0].styles.backgroundColor).toBe("#e5fbf6");
  });

  it("keeps a stripe colour on the section when the stripe has no body", () => {
    const html = `<!DOCTYPE html><html><body>
<table class="es-wrapper"><tr><td>
<table class="es-content" bgcolor="#112233"><tr><td><p>Stripe copy</p></td></tr></table>
</td></tr></table>
</body></html>`;
    const { content, report } = convertStripoTemplate(html);
    const section = sections(content.blocks)[0];
    expect(section.styles.backgroundColor).toBe("#112233");
    expect(section.wrapper).toBeUndefined();
    expect(JSON.stringify(section)).toContain("Stripe copy");
    expect(
      report.entries.filter(
        (entry) => entry.templaticalBlockType === "section",
      ),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("copies es-button inline paint onto the button block", () => {
    const { content } = convertStripoTemplate(styledButton);
    const buttons = content.blocks
      .flatMap((b) => (b.type === "section" ? b.children.flat() : [b]))
      .filter((b) => b.type === "button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toMatchObject({
      type: "button",
      text: "Reset password",
      url: "https://example.com/reset",
      backgroundColor: "#113f37",
      textColor: "#ffffff",
      borderRadius: 30,
    });
  });

  function styledButtonOf(anchorStyle: string, borderStyle = "") {
    const html = `<table class="es-wrapper"><tr><td><span class="es-button-border" style="${borderStyle}"><a class="es-button" href="https://example.com/x" style="background:#000;color:#fff;${anchorStyle}">Go</a></span></td></tr></table>`;
    const { content, report } = convertStripoTemplate(html);
    const button = content.blocks
      .flatMap((b) => (b.type === "section" ? b.children.flat() : [b]))
      .find((b) => b.type === "button");
    if (button?.type !== "button") throw new Error("expected a button");
    const entry = report.entries.find(
      (e) => e.templaticalBlockType === "button",
    );
    return {
      fontSize: button.fontSize,
      lineHeight: button.lineHeight,
      status: entry?.status,
      note: entry?.note,
    };
  }

  describe("button font size", () => {
    // 27px over the 18px label is 1.5.
    it("imports the anchor's px font size and measures a px line height against it", () => {
      expect(styledButtonOf("font-size:18px;line-height:27px")).toEqual({
        fontSize: 18,
        lineHeight: 1.5,
        status: "converted",
        note: undefined,
      });
    });

    it("falls back to the border wrapper's font size", () => {
      expect(styledButtonOf("line-height:30px", "font-size:20px")).toEqual({
        fontSize: 20,
        lineHeight: 1.5,
        status: "converted",
        note: undefined,
      });
    });

    it("prefers the anchor's font size to the wrapper's", () => {
      expect(styledButtonOf("font-size:18px", "font-size:24px").fontSize).toBe(
        18,
      );
    });

    // 17.6px renders at 18px, and 27px over 18px is 1.5.
    it("rounds the font size and measures a px line height against the rounded size", () => {
      expect(styledButtonOf("font-size:17.6px;line-height:27px")).toEqual({
        fontSize: 18,
        lineHeight: 1.5,
        status: "converted",
        note: undefined,
      });
    });

    // With no font size the label keeps the factory 15px, so 30px is 2.
    it("keeps the factory 15px for a missing font size, without a note", () => {
      expect(styledButtonOf("line-height:30px")).toEqual({
        fontSize: 15,
        lineHeight: 2,
        status: "converted",
        note: undefined,
      });
    });

    // A stated size it can't use is dropped, so the label is 15px and 30px is 2.
    it("notes a font size it cannot use and imports the label at 15px", () => {
      // 400 digits parse to Infinity, which is no size either.
      for (const value of [
        "2em",
        "120%",
        "large",
        "0px",
        "0.4px",
        "-4px",
        `${"9".repeat(400)}px`,
      ]) {
        expect(styledButtonOf(`font-size:${value};line-height:30px`)).toEqual({
          fontSize: 15,
          lineHeight: 2,
          status: "approximated",
          note: `Button font-size "${value}" could not be read; imported at 15px.`,
        });
      }
      expect(styledButtonOf("", "font-size:large")).toEqual({
        fontSize: 15,
        lineHeight: undefined,
        status: "approximated",
        note: 'Button font-size "large" could not be read; imported at 15px.',
      });
    });

    // The anchor's own value is the one that applies, even when it can't be
    // read, so the wrapper's size is not used in its place.
    it("does not fall back to the wrapper when the anchor's font size can't be read", () => {
      expect(styledButtonOf("font-size:2em", "font-size:20px").fontSize).toBe(
        15,
      );
    });
  });

  describe("button line height", () => {
    function lineHeightOf(anchorStyle: string, borderStyle = "") {
      const { lineHeight, status, note } = styledButtonOf(
        anchorStyle,
        borderStyle,
      );
      return { lineHeight, status, note };
    }

    // With no font size the label keeps the factory 15px, so 30px is twice it.
    it("reads the anchor's inline line height", () => {
      expect(lineHeightOf("line-height:150%")).toEqual({
        lineHeight: 1.5,
        status: "converted",
        note: undefined,
      });
      expect(lineHeightOf("line-height:30px").lineHeight).toBe(2);
      expect(lineHeightOf("line-height:1.75em").lineHeight).toBe(1.75);
    });

    it("falls back to the border wrapper's line height", () => {
      expect(lineHeightOf("", "line-height:1.6").lineHeight).toBe(1.6);
    });

    // A percentage or em line height inherits as the length it computes to on
    // the wrapper: 150% of 20px is 30px, 1.25 of the anchor's 24px label.
    it("resolves the wrapper's relative line height against its font size", () => {
      expect(
        styledButtonOf("font-size:24px", "font-size:20px;line-height:150%"),
      ).toEqual({
        fontSize: 24,
        lineHeight: 1.25,
        status: "converted",
        note: undefined,
      });
      // The label takes the wrapper's 20px, so the 30px line is 1.5 of it.
      expect(
        styledButtonOf("", "font-size:20px;line-height:150%"),
      ).toMatchObject({ fontSize: 20, lineHeight: 1.5 });
      expect(lineHeightOf("", "line-height:2em").lineHeight).toBe(2);
      // 200% of 16.5px is 33px; the label rounds to 17px, and 33 / 17 is 1.94.
      expect(
        styledButtonOf("", "font-size:16.5px;line-height:200%"),
      ).toMatchObject({ fontSize: 17, lineHeight: 1.94 });
    });

    // The label renders at the anchor's own font size, so a percentage, em or
    // number beside it keeps its ratio.
    it("keeps the anchor's relative line height as a multiple of its own px font size", () => {
      expect(styledButtonOf("font-size:30px;line-height:2em")).toEqual({
        fontSize: 30,
        lineHeight: 2,
        status: "converted",
        note: undefined,
      });
      expect(lineHeightOf("font-size:30px;line-height:200%").lineHeight).toBe(
        2,
      );
      expect(lineHeightOf("font-size:30px;line-height:1.5").lineHeight).toBe(
        1.5,
      );
      expect(styledButtonOf("font-size:16.5px;line-height:2em")).toMatchObject({
        fontSize: 17,
        lineHeight: 2,
      });
    });

    // The ratio is kept on the 15px label; the font-size note is the only loss.
    it("keeps a relative line height beside an anchor font size it cannot read", () => {
      for (const lineHeight of ["150%", "1.5em", "1.5"]) {
        expect(lineHeightOf(`font-size:2em;line-height:${lineHeight}`)).toEqual(
          {
            lineHeight: 1.5,
            status: "approximated",
            note: 'Button font-size "2em" could not be read; imported at 15px.',
          },
        );
      }
    });

    it("takes an explicit inherit from the wrapper", () => {
      expect(
        lineHeightOf("line-height:inherit", "line-height:1.6").lineHeight,
      ).toBe(1.6);
    });

    // 150% of the 15px stand-in is 22.5px, 1.25 of the anchor's 18px label.
    it("notes a wrapper with no font size when the anchor sets its own", () => {
      expect(styledButtonOf("font-size:18px", "line-height:150%")).toEqual({
        fontSize: 18,
        lineHeight: 1.25,
        status: "approximated",
        note: 'Button line-height "150%" inherits from a font-size that is not stated; resolved against 15px.',
      });
    });

    // 150% of an unreadable 2em stands in at 150% of the 15px label.
    it("notes a wrapper font size it cannot read", () => {
      expect(lineHeightOf("", "font-size:2em;line-height:150%")).toEqual({
        lineHeight: 1.5,
        status: "approximated",
        note: 'Button font-size "2em" could not be read; imported at 15px. Button line-height "150%" inherits from font-size "2em", which could not be read; resolved against 15px.',
      });
    });

    it("leaves 120%, normal and a missing value unset", () => {
      for (const style of ["line-height:120%", "line-height:normal", ""]) {
        expect(lineHeightOf(style)).toEqual({
          lineHeight: undefined,
          status: "converted",
          note: undefined,
        });
      }
    });

    it("notes a value it cannot keep and imports it at 1.2", () => {
      expect(lineHeightOf("line-height:auto")).toEqual({
        lineHeight: undefined,
        status: "approximated",
        note: 'Button line-height "auto" could not be read; imported at 1.2.',
      });
    });
  });

  it("maps es-left/es-right siblings to three columns", () => {
    const { content, report } = convertStripoTemplate(threeCol);
    const secs = sections(content.blocks);
    expect(secs.length).toBeGreaterThanOrEqual(1);
    const product = secs.find((s) => s.columns === "3");
    expect(product).toBeTruthy();
    expect(product!.children).toHaveLength(3);
    expect(JSON.stringify(product!.children[0])).toContain("Alpha gem copy");
    expect(JSON.stringify(product!.children[1])).toContain("Beta gem copy");
    expect(JSON.stringify(product!.children[2])).toContain("Gamma gem copy");
    expect(report.warnings.some((w) => w.includes("flattened"))).toBe(false);
    expect(report.summary.htmlFallback).toBe(0);
  });

  it("maps a multi-item es-menu to one menu block, not columns", () => {
    const { content, report } = convertStripoTemplate(navMenu);
    expect(elementIdIssues(content)).toEqual([]);
    const menus = content.blocks
      .flatMap((b) => (b.type === "section" ? b.children.flat() : [b]))
      .filter((b) => b.type === "menu");
    expect(menus).toHaveLength(1);
    expect(menus[0].type).toBe("menu");
    if (menus[0].type === "menu") {
      expect(menus[0].items.map((i) => i.text)).toEqual([
        "Home Link",
        "Shop Link",
        "About Link",
        "Contact Link",
      ]);
    }
    expect(report.warnings.some((w) => w.includes("flattened"))).toBe(false);
  });

  it("does not treat a one-item es-menu as a menu", () => {
    const { content } = convertStripoTemplate(oneItemMenu);
    const all = content.blocks.flatMap((b) =>
      b.type === "section" ? b.children.flat() : [b],
    );
    expect(all.some((b) => b.type === "menu")).toBe(false);
    expect(JSON.stringify(all)).toContain("Enter a new password");
  });

  it("keeps four floated columns", () => {
    const html = `<!DOCTYPE html><html><body>
<table class="es-wrapper"><tr><td>
<table class="es-content"><tr><td>
  <table class="es-left"><tr><td><p>Col Alpha</p></td></tr></table>
  <table class="es-left"><tr><td><p>Col Beta</p></td></tr></table>
  <table class="es-left"><tr><td><p>Col Gamma</p></td></tr></table>
  <table class="es-right"><tr><td><p>Col Delta</p></td></tr></table>
</td></tr></table>
</td></tr></table>
</body></html>`;
    const { content, report } = convertStripoTemplate(html);
    const product = sections(content.blocks).find((s) => s.columns === "4");
    expect(product).toBeTruthy();
    expect(product!.children).toHaveLength(4);
    expect(JSON.stringify(product!.children[0])).toContain("Col Alpha");
    expect(JSON.stringify(product!.children[1])).toContain("Col Beta");
    expect(JSON.stringify(product!.children[2])).toContain("Col Gamma");
    expect(JSON.stringify(product!.children[3])).toContain("Col Delta");
    expect(report.warnings.some((w) => w.includes("was flattened"))).toBe(
      false,
    );
    expect(
      report.entries.some(
        (e) => e.status === "approximated" && e.sourceTag === "es-content",
      ),
    ).toBe(false);
  });

  it("merges a fifth floated column into the fourth slot", () => {
    const html = `<!DOCTYPE html><html><body>
<table class="es-wrapper"><tr><td>
<table class="es-content"><tr><td>
  <table class="es-left"><tr><td><p>Col Alpha</p></td></tr></table>
  <table class="es-left"><tr><td><p>Col Beta</p></td></tr></table>
  <table class="es-left"><tr><td><p>Col Gamma</p></td></tr></table>
  <table class="es-left"><tr><td><p>Col Delta</p></td></tr></table>
  <table class="es-right"><tr><td><p>Col Epsilon</p></td></tr></table>
</td></tr></table>
</td></tr></table>
</body></html>`;
    const { content, report } = convertStripoTemplate(html);
    const product = sections(content.blocks).find((s) => s.columns === "4");
    expect(product).toBeTruthy();
    expect(product!.children).toHaveLength(4);
    expect(JSON.stringify(product!.children[3])).toContain("Col Delta");
    expect(JSON.stringify(product!.children[3])).toContain("Col Epsilon");
    expect(report.warnings).toContain(
      "Row with 5 columns was flattened; extra columns merged into the fourth slot. Templatical supports up to four columns per section.",
    );
  });

  it("reads 200px / 400px columns as 1-2", () => {
    const html = floatedRow(
      [
        floatedColumn("Left", { table: "200" }),
        floatedColumn("Right", { table: "400", side: "es-right" }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("1-2");
    expect(sections(content.blocks)[0].columnWidths).toBeUndefined();
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("reads widths within 1px of an unequal preset as that preset", () => {
    const layoutOf = (widths: string[]) => {
      const html = floatedRow(
        widths
          .map((table, index) =>
            floatedColumn(`C${index}`, {
              table,
              ...(index === widths.length - 1
                ? { side: "es-right" as const }
                : {}),
            }),
          )
          .join(""),
      );
      const section = sections(convertStripoTemplate(html).content.blocks)[0];
      return [section.columns, section.columnWidths];
    };
    expect(layoutOf(["150", "300", "150"])).toEqual(["1-2-1", undefined]);
    expect(layoutOf(["451", "150"])).toEqual(["3-1", undefined]);
    expect(layoutOf(["150", "451"])).toEqual(["1-3", undefined]);
    expect(layoutOf(["401", "200"])).toEqual(["2-1", undefined]);
    expect(layoutOf(["455", "150"])).toEqual(["2", [75.21, 24.79]]);
  });

  it("keeps three unequal cell widths as column widths", () => {
    const html = floatedRow(
      [
        floatedColumn("A", { cellStyle: "padding:0;width:180px" }),
        floatedColumn("B", { cellStyle: "padding:0;width:240px" }),
        floatedColumn("C", {
          cellStyle: "padding:0;width:180px",
          side: "es-right",
        }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("3");
    expect(sections(content.blocks)[0].columnWidths).toEqual([30, 40, 30]);
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("keeps four unequal declared widths as column widths", () => {
    const html = floatedRow(
      [
        floatedColumn("A", { table: "100" }),
        floatedColumn("B", { table: "200" }),
        floatedColumn("C", { table: "150" }),
        floatedColumn("D", { table: "150", side: "es-right" }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("4");
    expect(sections(content.blocks)[0].columnWidths).toEqual([
      16.67, 33.33, 25, 25,
    ]);
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("treats equal inline column widths as converted", () => {
    const html = floatedRow(
      [
        floatedColumn("Left", { table: "200", tableStyle: "width:100px" }),
        floatedColumn("Right", {
          table: "400",
          tableStyle: "width:100px",
          side: "es-right",
        }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("2");
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("reads unequal inline column widths over the width attributes", () => {
    const html = floatedRow(
      [
        floatedColumn("Left", { table: "400", tableStyle: "width:180px" }),
        floatedColumn("Right", {
          table: "180",
          tableStyle: "width:420px",
          side: "es-right",
        }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("2");
    expect(sections(content.blocks)[0].columnWidths).toEqual([30, 70]);
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("lets an inline cell width win over the cell's width attribute", () => {
    const html = floatedRow(
      [
        floatedColumn("Left", { cell: "400", cellStyle: "width:180px" }),
        floatedColumn("Right", {
          cell: "180",
          cellStyle: "width:420px",
          side: "es-right",
        }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("2");
    expect(sections(content.blocks)[0].columnWidths).toEqual([30, 70]);
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("names an unstated compiled column beside widths that differ", () => {
    const html = floatedRow(
      [
        floatedColumn("A", { table: "200" }),
        floatedColumn("B", { table: "400" }),
        floatedColumn("C", { side: "es-right" }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("3");
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "approximated",
        note: "Columns of 200px, 400px and an unstated width became three equal columns.",
      },
    ]);
  });

  it("keeps compiled widths within 1px converted", () => {
    const html = floatedRow(
      [
        floatedColumn("A", { cellStyle: "width:200px" }),
        floatedColumn("B", { cellStyle: "width:200px" }),
        floatedColumn("C", { cellStyle: "width:201px", side: "es-right" }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("3");
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("stays converted when fewer than two compiled columns state a width", () => {
    const html = floatedRow(
      [
        floatedColumn("Left", { table: "200" }),
        floatedColumn("Right", { side: "es-right" }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("2");
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "converted",
      },
    ]);
  });

  it("names unequal widths when a fifth column folds into the fourth", () => {
    const html = floatedRow(
      [
        floatedColumn("A", { table: "100" }),
        floatedColumn("B", { table: "200" }),
        floatedColumn("C", { table: "300" }),
        floatedColumn("D", { table: "400" }),
        floatedColumn("E", { table: "500", side: "es-right" }),
      ].join(""),
    );
    const { content, report } = convertStripoTemplate(html);
    expect(sections(content.blocks)[0].columns).toBe("4");
    expect(
      report.entries.filter((e) => e.templaticalBlockType === "section"),
    ).toEqual([
      {
        sourceTag: "es-content",
        templaticalBlockType: "section",
        status: "approximated",
        note: "Row with 5 columns was flattened; extra columns merged into the fourth slot. Templatical supports up to four columns per section. Columns of 100px, 200px, 300px, 400px and 500px became four equal columns.",
      },
    ]);
  });

  it("falls back to the root when there are no header/content/footer stripes", () => {
    const html = `<table class="es-wrapper"><tr><td><a class="es-button" href="https://example.com/x" style="background:#000;color:#fff">Go</a></td></tr></table>`;
    const { content } = convertStripoTemplate(html);
    const buttons = content.blocks
      .flatMap((b) => (b.type === "section" ? b.children.flat() : [b]))
      .filter((b) => b.type === "button");
    expect(buttons.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(buttons)).toContain("Go");
  });

  it("maps an es-spacer", () => {
    const html = `<!DOCTYPE html><html><body>
<table class="es-wrapper"><tr><td>
<table class="es-content"><tr><td>
  <div class="es-spacer" style="height:24px"></div>
</td></tr></table>
</td></tr></table>
</body></html>`;
    const { content } = convertStripoTemplate(html);
    const spacers = content.blocks
      .flatMap((b) => (b.type === "section" ? b.children.flat() : [b]))
      .filter((b) => b.type === "spacer");
    expect(spacers.length).toBeGreaterThanOrEqual(1);
  });

  it("maps es-social icons from title/src/alt", () => {
    const { content, report } = convertStripoTemplate(social);
    const icons = socialBlocks(content.blocks);
    expect(icons).toHaveLength(1);
    expect(icons[0].icons.map((i) => i.platform)).toEqual([
      "facebook",
      "twitter",
    ]);
    expect(icons[0].icons[0].url).toBe("https://facebook.com/brand");
    expect(socialEntry(report)).toEqual({
      sourceTag: "es-social",
      templaticalBlockType: "social",
      status: "converted",
    });
  });

  it("imports an unmatched icon with a src as a custom icon", () => {
    const { content, report } = convertStripoTemplate(
      socialTable(
        iconCell(
          "https://example.com/xing",
          `<img src="https://cdn.example/artsy/other.png" alt="Artsy" title="Gallery">`,
        ),
      ),
    );
    const icons = socialBlocks(content.blocks);
    expect(icons).toHaveLength(1);
    expect(icons[0].type).toBe("social");
    expect(icons[0].icons[0]).toMatchObject({
      platform: "custom",
      imageUrl: "https://cdn.example/artsy/other.png",
      url: "https://example.com/xing",
      alt: "Artsy",
    });
    expect(socialEntry(report)).toEqual({
      sourceTag: "es-social",
      templaticalBlockType: "social",
      status: "converted",
    });
  });

  it("keeps a recognised platform when the icon also has an image", () => {
    const { content, report } = convertStripoTemplate(
      socialTable(
        iconCell(
          "https://www.xing.com/pages/example",
          `<img src="https://cdn.example/icons/other.png" alt="Xing" title="Xing">`,
        ),
      ),
    );
    expect(socialBlocks(content.blocks)[0].icons[0]).toMatchObject({
      platform: "xing",
      url: "https://www.xing.com/pages/example",
    });
    expect(socialBlocks(content.blocks)[0].icons[0]).not.toHaveProperty(
      "imageUrl",
    );
    expect(socialEntry(report)).toEqual({
      sourceTag: "es-social",
      templaticalBlockType: "social",
      status: "converted",
    });
  });

  it("uses the image title when an unmatched icon has no alt", () => {
    const { content } = convertStripoTemplate(
      socialTable(
        iconCell(
          "https://example.com/lobby",
          `<img src="https://cdn.example/lobby.png" title="Lobby">`,
        ),
      ),
    );
    expect(socialBlocks(content.blocks)[0].icons[0]).toMatchObject({
      platform: "custom",
      imageUrl: "https://cdn.example/lobby.png",
      alt: "Lobby",
    });
  });

  it("omits alt when an unmatched icon names neither alt nor title", () => {
    const { content } = convertStripoTemplate(
      socialTable(
        iconCell(
          "https://example.com/lobby",
          `<img src="https://cdn.example/lobby.png">`,
        ),
      ),
    );
    const icon = socialBlocks(content.blocks)[0].icons[0];
    expect(icon).toMatchObject({
      platform: "custom",
      imageUrl: "https://cdn.example/lobby.png",
      url: "https://example.com/lobby",
    });
    expect(icon).not.toHaveProperty("alt");
  });

  it("does not count an unmatched icon that kept its image", () => {
    const { content, report } = convertStripoTemplate(
      socialTable(
        iconCell(
          "https://facebook.com/brand",
          `<img title="Facebook" src="https://cdn.example/facebook.png" alt="Fb">`,
        ) +
          iconCell(
            "https://example.com/xing",
            `<img src="https://cdn.example/artsy/other.png" alt="Artsy">`,
          ),
      ),
    );
    const icons = socialBlocks(content.blocks);
    expect(icons[0].icons.map((i) => i.platform)).toEqual([
      "facebook",
      "custom",
    ]);
    expect(icons[0].icons[1]).toMatchObject({
      imageUrl: "https://cdn.example/artsy/other.png",
      alt: "Artsy",
      url: "https://example.com/xing",
    });
    expect(socialEntry(report)).toEqual({
      sourceTag: "es-social",
      templaticalBlockType: "social",
      status: "converted",
    });
  });

  it("counts an unmatched icon with no src as a generic website icon", () => {
    const { content, report } = convertStripoTemplate(
      socialTable(
        iconCell(
          "https://facebook.com/brand",
          `<img title="Facebook" src="https://cdn.example/facebook.png" alt="Fb">`,
        ) + iconCell("https://example.com/artsy", `<img alt="Artsy">`),
      ),
    );
    expect(
      socialBlocks(content.blocks)[0].icons.map((i) => i.platform),
    ).toEqual(["facebook", "website"]);
    expect(socialEntry(report)).toEqual({
      sourceTag: "es-social",
      templaticalBlockType: "social",
      status: "approximated",
      note: "1 icon became a generic website icon.",
    });
  });

  it("counts every unmatched icon that has no src", () => {
    const { content, report } = convertStripoTemplate(
      socialTable(
        iconCell("https://example.com/artsy", `<img alt="Artsy">`) +
          iconCell("https://example.com/other", `<img title="Lobby">`),
      ),
    );
    expect(
      socialBlocks(content.blocks)[0].icons.map((i) => [i.platform, i.url]),
    ).toEqual([
      ["website", "https://example.com/artsy"],
      ["website", "https://example.com/other"],
    ]);
    expect(socialEntry(report)).toMatchObject({
      status: "approximated",
      note: "2 icons became generic website icons.",
    });
  });

  it("keeps an icon explicitly named website, web, or link converted", () => {
    const { content, report } = convertStripoTemplate(
      socialTable(
        [
          iconCell(
            "https://example.com",
            `<img title="Website" src="https://cdn.example/icons/other.png" alt="Website">`,
          ),
          iconCell(
            "https://example.com/web",
            `<img title="Web" src="https://cdn.example/icons/other.png" alt="Web">`,
          ),
          iconCell(
            "https://example.com/link",
            `<img title="Link" src="https://cdn.example/icons/other.png" alt="Link">`,
          ),
          iconCell(
            "https://example.com/globe",
            `<img src="https://cdn.example/icons/web-circle-colored.png">`,
          ),
        ].join(""),
      ),
    );
    expect(
      socialBlocks(content.blocks)[0].icons.map((i) => i.platform),
    ).toEqual(["website", "website", "website", "website"]);
    expect(socialEntry(report)).toEqual({
      sourceTag: "es-social",
      templaticalBlockType: "social",
      status: "converted",
    });
  });
});
