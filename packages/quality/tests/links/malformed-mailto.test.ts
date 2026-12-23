import { describe, expect, it } from "vitest";
import {
  createButtonBlock,
  createDefaultTemplateContent,
} from "@templatical/types";
import { lintLinks } from "../../src";

describe("link.malformed-mailto", () => {
  it("does not fire on a valid mailto", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [createButtonBlock({ url: "mailto:hi@example.com" })];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([]);
  });

  it("accepts query-string fragments (subject, cc, body)", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({
        url: "mailto:hi@example.com?subject=Hi&body=Hello",
      }),
    ];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([]);
  });

  it("accepts multiple comma-separated recipients", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "mailto:a@example.com,b@example.com" }),
    ];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([]);
  });

  it("fires when the address is empty", () => {
    const content = createDefaultTemplateContent();
    const b = createButtonBlock({ url: "mailto:" });
    content.blocks = [b];
    const issues = lintLinks(content).filter(
      (i) => i.ruleId === "link.malformed-mailto",
    );
    expect(issues).toHaveLength(1);
    expect(issues[0].blockId).toBe(b.id);
    expect(issues[0].severity).toBe("warning");
  });

  it("does not fire on a merge-tag recipient", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "mailto:{ email }" }),
      createButtonBlock({ url: "mailto:{{ email }}" }),
      createButtonBlock({ url: "mailto:hi@example.com,{{ email }}" }),
      createButtonBlock({ url: "mailto:%7B%20email%20%7D" }),
      createButtonBlock({
        url: "mailto:hi@example.com, {{ email | default: 'a@b.com', x: 1 }} ,x@y.co",
      }),
      createButtonBlock({
        url: "mailto:{{ email | default: 'support@example.com', allow_false: true }}",
      }),
      createButtonBlock({
        url: "mailto:hi@example.com,{{ email | default: 'a@b.com', x: 1 }}",
      }),
    ];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([]);
  });

  it("still flags a bad address next to a comma-bearing merge tag", () => {
    const content = createDefaultTemplateContent();
    const block = createButtonBlock({
      url: "mailto:{{ email | default: 'a@b.com', x: 1 }},nobody",
    });
    content.blocks = [block];
    expect(
      lintLinks(content)
        .filter((i) => i.ruleId === "link.malformed-mailto")
        .map((i) => i.blockId),
    ).toEqual([block.id]);
  });

  it("checks the recipient after an unmatched brace on its own", () => {
    const content = createDefaultTemplateContent();
    const block = createButtonBlock({ url: "mailto:a@example.com%7B,nobody" });
    content.blocks = [block];
    expect(
      lintLinks(content)
        .filter((i) => i.ruleId === "link.malformed-mailto")
        .map((i) => i.blockId),
    ).toEqual([block.id]);
  });

  it("accepts a literal brace in the local part", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "mailto:%7Buser@example.com" }),
      createButtonBlock({ url: "mailto:us%7Der@example.com" }),
      createButtonBlock({
        url: "mailto:%7Buser@example.com,other%7D@example.org",
      }),
    ];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([]);
  });

  it("accepts a percent-encoded recipient", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "mailto:user%40example.com" }),
      createButtonBlock({
        url: "mailto:user%40example.com?subject=Hi%20there",
      }),
      createButtonBlock({ url: "mailto:a%40x.com%2Cb%40y.com" }),
    ];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([]);
  });

  it("accepts an encoded quoted local part containing @", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "mailto:%22not%40me%22@example.org" }),
    ];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([]);
  });

  it("accepts a quoted local part containing a recipient comma", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: 'mailto:"a,b"@example.org,next@example.org' }),
    ];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([]);
  });

  it("fires when percent-decoding the recipient fails", () => {
    const content = createDefaultTemplateContent();
    // A literal "@" would pass the shape check; the broken escape is the defect.
    const block = createButtonBlock({ url: "mailto:hi@example.com%ZZ" });
    content.blocks = [block];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([
      {
        blockId: block.id,
        ruleId: "link.malformed-mailto",
        category: "link",
        severity: "warning",
        message: "mailto: link is malformed.",
        suggestion:
          "Put a single recipient address before any query string (e.g. mailto:hello@example.com).",
        reference:
          "https://docs.templatical.com/quality/links/rule-catalog#malformed-uris",
        fix: undefined,
      },
    ]);
  });

  it("fires when the address has no `@`", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [createButtonBlock({ url: "mailto:notanemail" })];
    const issues = lintLinks(content).filter(
      (i) => i.ruleId === "link.malformed-mailto",
    );
    expect(issues).toHaveLength(1);
  });

  it("fires when the local or domain part is empty", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "mailto:@example.com" }),
      createButtonBlock({ url: "mailto:hi@" }),
    ];
    const issues = lintLinks(content).filter(
      (i) => i.ruleId === "link.malformed-mailto",
    );
    expect(issues).toHaveLength(2);
  });

  it("fires when the domain is missing a dot", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [createButtonBlock({ url: "mailto:hi@localhost" })];
    const issues = lintLinks(content).filter(
      (i) => i.ruleId === "link.malformed-mailto",
    );
    expect(issues).toHaveLength(1);
  });

  it("does not fire on non-mailto schemes", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [createButtonBlock({ url: "https://example.com" })];
    expect(
      lintLinks(content).filter((i) => i.ruleId === "link.malformed-mailto"),
    ).toEqual([]);
  });

  it("respects severity override and `off` disables the rule", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [createButtonBlock({ url: "mailto:notanemail" })];

    const promoted = lintLinks(content, {
      rules: { "link.malformed-mailto": "error" },
    }).find((i) => i.ruleId === "link.malformed-mailto");
    expect(promoted?.severity).toBe("error");

    const off = lintLinks(content, {
      rules: { "link.malformed-mailto": "off" },
    }).filter((i) => i.ruleId === "link.malformed-mailto");
    expect(off).toEqual([]);

    expect(lintLinks(content, { disabled: true })).toEqual([]);
    expect(lintLinks(content, { link: false })).toEqual([]);
  });

  it.each([
    [
      "an escaped quote inside a quoted local part",
      "mailto:%22a%5C%22b%22@example.org",
      false,
    ],
    [
      "an unclosed quote in the recipient list",
      "mailto:%22abc@example.org",
      true,
    ],
    ["an unclosed quote in one recipient", "mailto:a@x.com,%22b@y.com", true],
    ["an empty recipient between commas", "mailto:a@x.com,,b@y.com", true],
  ])("treats %s correctly", (_label, url, malformed) => {
    const content = createDefaultTemplateContent();
    const button = createButtonBlock({ url });
    content.blocks = [button];
    expect(
      lintLinks(content)
        .filter((i) => i.ruleId === "link.malformed-mailto")
        .map((i) => i.blockId),
    ).toEqual(malformed ? [button.id] : []);
  });
});
