import { describe, expect, it } from "vitest";
import {
  createButtonBlock,
  createDefaultTemplateContent,
  createParagraphBlock,
} from "@templatical/types";
import { lintLinks } from "../../src";

describe("link.unsupported-protocol", () => {
  it("does not fire on http/https/mailto/tel/sms", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "https://example.com" }),
      createButtonBlock({ url: "http://example.com" }),
      createButtonBlock({ url: "mailto:hi@example.com" }),
      createButtonBlock({ url: "tel:+15551234567" }),
      createButtonBlock({ url: "sms:+15551234567" }),
    ];
    const issues = lintLinks(content).filter(
      (i) => i.ruleId === "link.unsupported-protocol",
    );
    expect(issues).toEqual([]);
  });

  it("does not treat a scheme-less host:port or a Windows drive path as a protocol", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "localhost:3000/path" }),
      createButtonBlock({ url: "example.com:8080" }),
      createButtonBlock({ url: "localhost:3000" }),
      createButtonBlock({ url: "example.com:8080?view=full" }),
      createButtonBlock({ url: "localhost:3000#top" }),
      createButtonBlock({ url: "C:/Windows/note.txt" }),
      createButtonBlock({ url: "C:\\Windows\\note.txt" }),
    ];
    expect(
      lintLinks(content).filter(
        (i) => i.ruleId === "link.unsupported-protocol",
      ),
    ).toEqual([]);
  });

  it("reports a one-letter scheme with an explicit scheme separator", () => {
    const content = createDefaultTemplateContent();
    const block = createButtonBlock({ url: "x://example.com" });
    content.blocks = [block];
    expect(
      lintLinks(content).filter(
        (i) => i.ruleId === "link.unsupported-protocol",
      ),
    ).toEqual([
      {
        blockId: block.id,
        ruleId: "link.unsupported-protocol",
        category: "link",
        severity: "warning",
        message:
          'URL uses the "x" protocol, which most email clients do not support.',
        suggestion: "Use http, https, mailto, tel, or sms.",
        reference:
          "https://docs.templatical.com/quality/links/rule-catalog#unsupported-protocols",
        fix: undefined,
      },
    ]);
  });

  it("reports a custom scheme with a numeric payload", () => {
    const content = createDefaultTemplateContent();
    const block = createButtonBlock({ url: "myapp:1234" });
    content.blocks = [block];
    expect(
      lintLinks(content).filter(
        (i) => i.ruleId === "link.unsupported-protocol",
      ),
    ).toEqual([
      {
        blockId: block.id,
        ruleId: "link.unsupported-protocol",
        category: "link",
        severity: "warning",
        message:
          'URL uses the "myapp" protocol, which most email clients do not support.',
        suggestion: "Use http, https, mailto, tel, or sms.",
        reference:
          "https://docs.templatical.com/quality/links/rule-catalog#unsupported-protocols",
        fix: undefined,
      },
    ]);
  });

  it("does not fire on relative URLs or bare paths", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "/path/to/page" }),
      createButtonBlock({ url: "page.html" }),
      createButtonBlock({ url: "#anchor" }),
    ];
    const issues = lintLinks(content).filter(
      (i) => i.ruleId === "link.unsupported-protocol",
    );
    expect(issues).toEqual([]);
  });

  it("does not fire on dangerous-script schemes (javascript/data/vbscript — their own rule covers them)", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "javascript:alert(1)" }),
      createButtonBlock({ url: "data:text/html,<script>1</script>" }),
      createButtonBlock({ url: "vbscript:msgbox(1)" }),
    ];
    const issues = lintLinks(content).filter(
      (i) => i.ruleId === "link.unsupported-protocol",
    );
    expect(issues).toEqual([]);
  });

  it("fires on ftp:, file:, and custom app schemes", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createButtonBlock({ url: "ftp://example.com/file" }),
      createButtonBlock({ url: "file:///etc/passwd" }),
      createButtonBlock({ url: "myapp://open?id=42" }),
    ];
    const issues = lintLinks(content).filter(
      (i) => i.ruleId === "link.unsupported-protocol",
    );
    expect(issues).toHaveLength(3);
    expect(issues[0].severity).toBe("warning");
    const protocols = issues.map((i) => i.message.match(/"([^"]+)"/)?.[1]);
    expect(protocols).toEqual(["ftp", "file", "myapp"]);
  });

  it("fires on anchors inside paragraph content", () => {
    const content = createDefaultTemplateContent();
    const paragraph = createParagraphBlock({
      content: '<p><a href="ftp://x">x</a></p>',
    });
    content.blocks = [paragraph];
    const issues = lintLinks(content).filter(
      (i) => i.ruleId === "link.unsupported-protocol",
    );
    expect(issues).toHaveLength(1);
    expect(issues[0].blockId).toBe(paragraph.id);
  });

  it("respects severity override and `off` disables the rule", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [createButtonBlock({ url: "ftp://example.com" })];

    const promoted = lintLinks(content, {
      rules: { "link.unsupported-protocol": "error" },
    }).find((i) => i.ruleId === "link.unsupported-protocol");
    expect(promoted?.severity).toBe("error");

    const off = lintLinks(content, {
      rules: { "link.unsupported-protocol": "off" },
    }).filter((i) => i.ruleId === "link.unsupported-protocol");
    expect(off).toEqual([]);

    expect(lintLinks(content, { disabled: true })).toEqual([]);
    expect(lintLinks(content, { link: false })).toEqual([]);
  });
});
