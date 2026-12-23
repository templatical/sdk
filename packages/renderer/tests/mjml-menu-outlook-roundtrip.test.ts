import { describe, expect, it } from "vitest";
import mjml2html from "mjml";
import {
  createDefaultTemplateContent,
  createMenuBlock,
} from "@templatical/types";
import { renderToMjml } from "../src";

/**
 * Issue #1515: classic Outlook for Windows ignores horizontal padding on an
 * inline span, so a menu's gap vanished there. The renderer adds a Word-only
 * table whose separator cell carries the gap. This compiles the renderer's
 * output with mjml@5 to prove the conditional comments reach the HTML intact
 * and that every other client still gets the inline markup alone.
 */
async function compileMenu(): Promise<string> {
  const content = {
    ...createDefaultTemplateContent(),
    blocks: [
      createMenuBlock({
        items: [
          {
            id: "1",
            text: "agenda",
            url: "/agenda",
            openInNewTab: false,
            bold: true,
            underline: false,
          },
          {
            id: "2",
            text: "contact",
            url: "/contact",
            openInNewTab: false,
            bold: true,
            underline: false,
          },
        ],
        separator: "|",
        separatorColor: "#cccccc",
        spacing: 30,
        textAlign: "right",
      }),
    ],
  };
  const result = await mjml2html(await renderToMjml(content));
  expect(result.errors).toEqual([]);
  return result.html;
}

describe("menu gap in classic Outlook (#1515)", () => {
  it("compiles the separator's padded Outlook cell into the HTML", async () => {
    const html = await compileMenu();
    expect(html).toMatch(
      /<!--\[if mso\]><table role="presentation" border="0" cellpadding="0" cellspacing="0" align="right" dir="ltr"><tr><td style="[^"]*"><!\[endif\]--><a href="\/agenda"/,
    );
    expect(html).toMatch(
      /agenda<\/a><!--\[if mso\]><\/td><td style="[^"]*padding:0 30px;"><!\[endif\]--><span style="[^"]*padding: 0 30px;">\|<\/span><!--\[if mso\]><\/td><td style="[^"]*"><!\[endif\]--><a href="\/contact"/,
    );
    expect(html).toContain(
      "contact</a><!--[if mso]></td></tr></table><![endif]-->",
    );
  });

  it("leaves non-Outlook clients only the inline menu", async () => {
    const html = await compileMenu();
    const withoutOutlook = html.replace(
      /<!--\[if mso[\s\S]*?<!\[endif\]-->/g,
      "",
    );
    const start = withoutOutlook.indexOf('<a href="/agenda"');
    const end = withoutOutlook.indexOf("contact</a>") + "contact</a>".length;
    expect(withoutOutlook.slice(start, end)).toBe(
      '<a href="/agenda" style="color: #1a1a1a; text-decoration: none; font-weight: bold">agenda</a>' +
        '<span style="color: #cccccc; padding: 0 30px;">|</span>' +
        '<a href="/contact" style="color: #1a1a1a; text-decoration: none; font-weight: bold">contact</a>',
    );
  });
});
