import { describe, expect, it } from "vitest";
import { convertStripoTemplate } from "../converter";
import type { Block, SectionBlock } from "@templatical/types";

function sections(blocks: Block[]): SectionBlock[] {
  return blocks.filter(
    (block): block is SectionBlock => block.type === "section",
  );
}

function contents(blocks: Block[]): string[] {
  return sections(blocks).map((section) => JSON.stringify(section.children));
}

describe("Stripo review regressions", () => {
  it("keeps mixed structure and structureless stripes in document order", () => {
    const html = `<html><body><table><tr><td class="esd-stripe"><table><tr><td class="esd-structure"><table><tr><td class="esd-container-frame"><div class="esd-block-text"><p>Header copy</p></div></td></tr></table></td></tr></table></td></tr><tr><td class="esd-stripe"><table><tr><td class="esd-block-button"><a class="es-button" href="https://example.com/footer">Footer action</a></td></tr></table></td></tr></table></body></html>`;
    const { content, report } = convertStripoTemplate(html);
    expect(contents(content.blocks)).toHaveLength(2);
    expect(contents(content.blocks)[0]).toContain("Header copy");
    expect(contents(content.blocks)[1]).toContain("Footer action");
    expect(
      report.entries
        .filter((entry) => entry.templaticalBlockType === "section")
        .map((entry) => [entry.sourceTag, entry.status]),
    ).toEqual([
      ["esd-structure", "converted"],
      ["esd-stripe", "converted"],
    ]);
  });

  it("keeps a structure outside stripes alongside a structureless stripe", () => {
    const html = `<html><body><div class="esd-structure"><div class="esd-block-text"><p>Outside copy</p></div></div><div class="esd-stripe"><div class="esd-block-text"><p>Stripe copy</p></div></div></body></html>`;
    const { content, report } = convertStripoTemplate(html);
    expect(contents(content.blocks)).toHaveLength(2);
    expect(contents(content.blocks)[0]).toContain("Outside copy");
    expect(contents(content.blocks)[1]).toContain("Stripe copy");
    expect(
      report.entries
        .filter((entry) => entry.templaticalBlockType === "section")
        .map((entry) => entry.sourceTag),
    ).toEqual(["esd-structure", "esd-stripe"]);
  });

  it("keeps an unlabelled paragraph beside a labelled button in one frame", () => {
    const html = `<html><body><table class="esd-stripe"><tr><td class="esd-structure"><table><tr><td class="esd-container-frame"><table><!-- block order --><tr><td class="esd-block-button"><a class="es-button" href="https://example.com/go">Go now</a></td></tr><tr><td><p>Unlabelled detail</p></td></tr></table></td></tr></table></td></tr></table></body></html>`;
    const { content, report } = convertStripoTemplate(html);
    expect(contents(content.blocks)[0]).toContain("Go now");
    expect(contents(content.blocks)[0]).toContain("Unlabelled detail");
    expect(
      report.entries.some(
        (entry) =>
          entry.templaticalBlockType === "paragraph" &&
          entry.status === "converted",
      ),
    ).toBe(true);
  });

  it("does not reimport content from an excluded hidden frame", () => {
    const html = `<html><body><table class="esd-stripe"><tr><td class="esd-structure"><table><tr><td class="esd-container-frame esd-hidden"><div class="esd-block-button"><a class="es-button" href="https://example.com/hide">Hidden action</a></div></td></tr></table></td></tr></table></body></html>`;
    const { content, report } = convertStripoTemplate(html);
    expect(contents(content.blocks)).toEqual(["[[]]"]);
    expect(
      report.entries.some((entry) => entry.sourceTag === "esd-block-button"),
    ).toBe(false);
    expect(
      report.entries.some(
        (entry) =>
          entry.sourceTag === "esd-container-frame" &&
          entry.status === "skipped" &&
          entry.note === "Hidden frame omitted.",
      ),
    ).toBe(true);
  });

  it("keeps visible content in a structure with no frames", () => {
    const html = `<html><body><div class="esd-structure"><p>Visible loose copy</p></div></body></html>`;
    const { content, report } = convertStripoTemplate(html);
    expect(contents(content.blocks)[0]).toContain("Visible loose copy");
    expect(
      report.entries.some(
        (entry) =>
          entry.templaticalBlockType === "paragraph" &&
          entry.status === "converted",
      ),
    ).toBe(true);
  });

  it("keeps an editor fragment without stripes or structures", () => {
    const html = `<div class="esd-block-text"><p>Loose editor copy</p></div>`;
    const { content, report } = convertStripoTemplate(html);
    expect(JSON.stringify(content.blocks)).toContain("Loose editor copy");
    expect(
      report.entries.some(
        (entry) =>
          entry.templaticalBlockType === "paragraph" &&
          entry.status === "converted",
      ),
    ).toBe(true);
  });

  it("converts a compiled cell stripe with a nested content table", () => {
    const html = `<html><body><table class="es-wrapper"><tr><td class="es-content" bgcolor="#112233"><table><tr><td style="padding:12px"><p>Cell stripe copy</p></td></tr></table></td></tr></table></body></html>`;
    const { content, report } = convertStripoTemplate(html);
    expect(contents(content.blocks)).toHaveLength(1);
    expect(contents(content.blocks)[0]).toContain("Cell stripe copy");
    expect(
      report.entries
        .filter((entry) => entry.templaticalBlockType === "section")
        .map((entry) => [entry.sourceTag, entry.status]),
    ).toEqual([["es-content", "converted"]]);
  });
});

describe("unlabelled frame content beside hidden or labelled parts", () => {
  const frame = (inner: string) =>
    `<html><body><table><tr><td class="esd-structure"><table><tr><td class="esd-container-frame">${inner}</td></tr></table></td></tr></table></body></html>`;

  it("keeps paragraph boundaries when hidden descendants are pruned", () => {
    const { content } = convertStripoTemplate(
      frame(
        '<p>First<span class="esd-hidden">X</span></p><p>Second<span class="esd-hidden">Y</span><b class="lead">kept</b></p>',
      ),
    );
    const html = contents(content.blocks).join("");
    expect(html).toContain("First</p>");
    expect(html).toContain("<p>Second");
    expect(html).not.toContain("FirstSecond");
    expect(html).not.toMatch(/X|Y/);
    expect(html).toContain('<b class=\\"lead\\">kept</b>');
  });

  it("keeps an element whole when a labelled block sits inside a hidden part of it", () => {
    const { content } = convertStripoTemplate(
      frame(
        '<p>First <b>bold<span class="esd-hidden"><i class="esd-block-text">X</i></span></b></p>',
      ),
    );
    const html = contents(content.blocks).join("");
    expect(html).toContain("<p>First <b>bold</b></p>");
    expect(html).not.toContain("X");
  });

  it("keeps a media element whose only text was a hidden part", () => {
    const { content } = convertStripoTemplate(
      frame(
        '<img src="https://example.com/a.png" alt=""><video controls src="https://example.com/clip.mp4"><span class="esd-hidden">Hidden</span></video>',
      ),
    );
    const html = contents(content.blocks).join("");
    expect(html).toContain("clip.mp4");
    expect(html).not.toContain("Hidden");
  });

  it("drops a hidden sibling of a labelled block", () => {
    const { content } = convertStripoTemplate(
      frame(
        '<div><span class="esd-hidden">Secret</span><div class="esd-block-text"><p>Shown</p></div></div>',
      ),
    );
    const html = contents(content.blocks).join("");
    expect(html).toContain("<p>Shown</p>");
    expect(html).not.toContain("Secret");
  });

  it("keeps escaped text as text beside a labelled block", () => {
    const { content } = convertStripoTemplate(
      frame(
        '&lt;img src=x onerror=alert(1)&gt;<div class="esd-block-button"><a class="es-button" href="https://example.com">Buy</a></div>',
      ),
    );
    const html = contents(content.blocks).join("");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img");
    expect(html).not.toContain('"type":"image"');
  });
});
