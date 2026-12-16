// @vitest-environment happy-dom
import "./dom-stubs";
import { computed, ref } from "vue";
import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createHtmlBlock } from "@templatical/types";
import enTranslations from "../src/i18n/locales/en";
import {
  HTML_BLOCK_PREVIEW_KEY,
  MERGE_TAGS_KEY,
  TRANSLATIONS_KEY,
  USE_MERGE_TAG_SAMPLES_KEY,
} from "../src/keys";
import HtmlBlock from "../src/components/blocks/HtmlBlock.vue";

function mountHtmlBlock(opts: {
  // Stored or imported JSON can hold a non-string here.
  content: unknown;
  preview: boolean;
  useSamples?: boolean;
}) {
  const block = {
    ...createHtmlBlock(),
    content: opts.content as string,
  };
  return mount(HtmlBlock, {
    props: { block, viewport: "desktop" as const },
    global: {
      provide: {
        [TRANSLATIONS_KEY as symbol]: enTranslations,
        [HTML_BLOCK_PREVIEW_KEY as symbol]: opts.preview,
        [USE_MERGE_TAG_SAMPLES_KEY as symbol]: computed(
          () => opts.useSamples === true,
        ),
        [MERGE_TAGS_KEY as symbol]: ref([
          { value: "{{first_name}}", sample: "Ada", label: "First" },
        ]),
      },
    },
  });
}

describe("HtmlBlock preview (config.htmlBlockPreview)", () => {
  it("renders the static placeholder — not an iframe — when preview is disabled", () => {
    const wrapper = mountHtmlBlock({ content: "<p>Hi</p>", preview: false });
    expect(wrapper.find("iframe").exists()).toBe(false);
    expect(wrapper.text()).toContain(enTranslations.html.preview);
  });

  it("renders a sandboxed iframe with the content and base styles when enabled", () => {
    const content = "<p>Hi</p>";
    const wrapper = mountHtmlBlock({ content, preview: true });
    const iframe = wrapper.find("iframe");
    const srcdoc = iframe.attributes("srcdoc") ?? "";
    expect(iframe.exists()).toBe(true);
    expect(srcdoc).toContain("<p>Hi</p>");
    expectPreviewStyles(srcdoc);
    expect(wrapper.props("block").content).toBe(content);
  });

  it("lets pointer events fall through the iframe so clicking the preview selects the block", () => {
    const wrapper = mountHtmlBlock({
      content: '<img src="{{guest.qr_code_image_data}}">',
      preview: true,
    });
    expect(wrapper.find("iframe").classes()).toContain(
      "tpl:pointer-events-none",
    );
  });

  it("sandboxes the iframe WITHOUT allow-scripts (the security contract)", () => {
    const wrapper = mountHtmlBlock({ content: "<p>Hi</p>", preview: true });
    const sandbox = wrapper.find("iframe").attributes("sandbox");
    expect(sandbox).toBe("allow-same-origin");
    expect(sandbox).not.toContain("allow-scripts");
  });

  it("shows the empty-state placeholder when enabled but content is blank", () => {
    const wrapper = mountHtmlBlock({ content: "   ", preview: true });
    expect(wrapper.find("iframe").exists()).toBe(false);
    expect(wrapper.text()).toContain(enTranslations.html.empty);
  });

  it("substitutes merge-tag samples in the iframe srcdoc", () => {
    const content = "<p>Hi {{first_name}}</p>";
    const wrapper = mountHtmlBlock({
      content,
      preview: true,
      useSamples: true,
    });
    const srcdoc = wrapper.find("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>Hi Ada</p>");
    expect(srcdoc).not.toContain("{{first_name}}");
    expect(wrapper.props("block").content).toBe(content);
  });

  it("sizes the iframe from the document height on load", async () => {
    const wrapper = mountHtmlBlock({ content: "<p>Hi</p>", preview: true });
    const iframe = wrapper.find("iframe");
    Object.defineProperty(iframe.element, "contentDocument", {
      value: {
        body: { scrollHeight: 80 },
        documentElement: { scrollHeight: 140 },
      },
    });
    await iframe.trigger("load");
    expect((iframe.element as HTMLIFrameElement).style.height).toBe("140px");
  });

  it("shrinks the iframe height when a later srcdoc is shorter", async () => {
    const wrapper = mountHtmlBlock({ content: "<p>tall</p>", preview: true });
    const iframe = wrapper.find("iframe");
    const el = iframe.element as HTMLIFrameElement;
    let contentHeight = 1096;
    // scrollHeight is live: documentElement stays at least as tall as the
    // iframe's current pixel height, which is what stops a stale height
    // from shrinking unless the frame is reset before the read.
    Object.defineProperty(el, "contentDocument", {
      configurable: true,
      get() {
        return {
          get body() {
            return { scrollHeight: contentHeight };
          },
          get documentElement() {
            const viewport = parseFloat(el.style.height) || 0;
            return { scrollHeight: Math.max(contentHeight, viewport) };
          },
        };
      },
    });
    await iframe.trigger("load");
    expect(el.style.height).toBe("1096px");

    contentHeight = 48;
    await wrapper.setProps({
      block: createHtmlBlock({ content: "<p>short</p>" }),
    });
    await iframe.trigger("load");
    expect(el.style.height).toBe("48px");

    contentHeight = 200;
    await wrapper.setProps({
      block: createHtmlBlock({ content: "<p>mid</p>" }),
    });
    await iframe.trigger("load");
    expect(el.style.height).toBe("200px");
  });

  it("disconnects the observer when the preview is torn down", async () => {
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect = disconnect;
      },
    );
    const wrapper = mountHtmlBlock({ content: "<p>Hi</p>", preview: true });
    const iframe = wrapper.find("iframe");
    Object.defineProperty(iframe.element, "contentDocument", {
      value: {
        body: { scrollHeight: 40 },
        documentElement: { scrollHeight: 40 },
      },
    });
    await iframe.trigger("load");
    await wrapper.setProps({
      block: createHtmlBlock({ content: "" }),
    });
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it.each([null, undefined, 42])(
    "treats non-string content (%s) as empty instead of throwing",
    (content) => {
      for (const preview of [false, true]) {
        const wrapper = mountHtmlBlock({ content, preview, useSamples: true });
        expect(wrapper.find("iframe").exists()).toBe(false);
        expect(wrapper.text()).toBe(enTranslations.html.empty);
      }
    },
  );

  it.each([
    ["a statement", '{% set waveInfo = {"a": 1} %}'],
    [
      "multiline statements and a loop",
      `{% set waveInfo = {
  "name": "A"
} %}
{% set waveCounts = waveInfo|length %}
{% for item in items %}
{% endfor %}`,
    ],
    ["whitespace control", "{%- set totalVAT = 19 -%}"],
    ["a comment", "{# not shown #}"],
    ["a multiline comment", "{#\n  hidden\n#}"],
    ["a whitespace-controlled comment", "{#- hidden -#}"],
    [
      "empty tags around logic",
      '<div style="font-size:16px;text-align:center" align="center">{% set x = 1 %}</div><p> </p><br><br/>',
    ],
    ["a non-breaking space", "<div>&nbsp;{% set x = 1 %}&#160;</div>"],
  ])(
    "renders a compact logic placeholder and no iframe for %s",
    (_label, content) => {
      const wrapper = mountHtmlBlock({ content, preview: true });
      const chip = wrapper.get('[data-testid="html-logic-placeholder"]');
      expect(wrapper.find("iframe").exists()).toBe(false);
      expect(chip.text()).toBe(enTranslations.html.logicOnly);
      expect(chip.classes().join(" ")).not.toContain("min-h-");
      expect(chip.classes()).not.toContain("tpl:pointer-events-none");
      expect(wrapper.text()).not.toContain("{%");
      expect(wrapper.text()).not.toContain("{#");
      expect(wrapper.props("block").content).toBe(content);
    },
  );

  it("keeps the static placeholder when preview is off, even for logic-only content", () => {
    const content = "{% set x = 1 %}";
    const wrapper = mountHtmlBlock({ content, preview: false });
    expect(wrapper.find("iframe").exists()).toBe(false);
    expect(
      wrapper.find('[data-testid="html-logic-placeholder"]').exists(),
    ).toBe(false);
    expect(wrapper.text()).toContain(enTranslations.html.preview);
    expect(wrapper.props("block").content).toBe(content);
  });

  it("strips statements and comments from a mixed block and keeps the table", () => {
    const content = [
      '<div style="text-align:center">',
      "<table><tr><td>Net</td><td>10</td></tr></table>",
      "{% set totalVAT = 19 %}",
      "{%- set total = 12 -%}",
      "{# hidden note #}",
      "<p>Hi {{first_name}}</p>",
      "</div>",
    ].join("");
    const wrapper = mountHtmlBlock({
      content,
      preview: true,
      useSamples: true,
    });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<table><tr><td>Net</td><td>10</td></tr></table>");
    expect(srcdoc).toContain("<p>Hi Ada</p>");
    expect(srcdoc).not.toContain("{%");
    expect(srcdoc).not.toContain("{#");
    expect(srcdoc).not.toContain("totalVAT");
    expect(srcdoc).not.toContain("hidden note");
    expectPreviewStyles(srcdoc);
    expect(wrapper.props("block").content).toBe(content);
  });

  it("leaves {{ }} tokens in the preview when samples are off", () => {
    const content = "<p>Hi {{first_name}}</p>{% set totalVAT = 1 %}";
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>Hi {{first_name}}</p>");
    expect(srcdoc).not.toContain("{%");
    expect(srcdoc).not.toContain("Ada");
    expect(
      wrapper.find('[data-testid="html-logic-placeholder"]').exists(),
    ).toBe(false);
    expect(wrapper.props("block").content).toBe(content);
  });

  it("injects the base style into a full document without nesting a second html element", () => {
    const content =
      "<!DOCTYPE html><html><head><title>x</title></head><body><p>Hi</p></body></html>";
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc.match(/<html/gi)).toEqual(["<html"]);
    expect(srcdoc).toContain("<head><style>");
    expect(srcdoc).toContain("<p>Hi</p>");
    expectPreviewStyles(srcdoc);
    expect(wrapper.props("block").content).toBe(content);
  });

  it.each([
    ["an image", '<img src="qr.png" alt="code">'],
    ["a rule", "<hr>"],
  ])("still previews %s when the rest is logic", (_label, markup) => {
    const content = `${markup}{% set x = 1 %}{# note #}`;
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain(markup);
    expect(srcdoc).not.toContain("{%");
    expect(srcdoc).not.toContain("{#");
    expect(wrapper.props("block").content).toBe(content);
  });

  it.each([
    ["a quoted closing delimiter", '{% set x = "%}" %}'],
    ["a single-quoted closing delimiter", "{% set x = '%}' %}"],
    ["an escaped quote before a closing delimiter", '{% set x = "a\\"%}" %}'],
    ["a quoted brace", '{% set a = {"b": "}"} %}'],
    ["a multiline statement with a quoted delimiter", '{% set x = "%}"\n%}'],
  ])(
    "renders a logic placeholder when a statement contains %s",
    (_label, content) => {
      const wrapper = mountHtmlBlock({ content, preview: true });
      const chip = wrapper.get('[data-testid="html-logic-placeholder"]');
      expect(wrapper.find("iframe").exists()).toBe(false);
      expect(chip.text()).toBe(enTranslations.html.logicOnly);
      expect(wrapper.text()).not.toContain("%}");
      expect(wrapper.props("block").content).toBe(content);
    },
  );

  it("keeps text that follows a statement whose value quotes %}", () => {
    const content = '{% set x = "%}" %}<p>Hi</p>';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>Hi</p>");
    expect(srcdoc).not.toContain("%}");
    expect(srcdoc).not.toContain("{%");
    expect(
      wrapper.find('[data-testid="html-logic-placeholder"]').exists(),
    ).toBe(false);
    expect(wrapper.props("block").content).toBe(content);
  });

  it("keeps an adjacent {{ }} token when a statement follows it", () => {
    const content = "{{ var }}{% if x %}";
    const wrapper = mountHtmlBlock({
      content,
      preview: true,
      useSamples: true,
    });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("{{ var }}");
    expect(srcdoc).not.toContain("{%");
    expect(srcdoc).not.toContain("if x");
    expect(
      wrapper.find('[data-testid="html-logic-placeholder"]').exists(),
    ).toBe(false);
    expect(wrapper.props("block").content).toBe(content);
  });

  it.each([
    ["an empty table", "<table></table>"],
    ["a whitespace-only table", "<table> \n </table>"],
    ["an empty picture", "<picture></picture>"],
  ])(
    "renders %s in the iframe instead of the logic placeholder",
    (_label, content) => {
      const wrapper = mountHtmlBlock({ content, preview: true });
      expect(
        wrapper.find('[data-testid="html-logic-placeholder"]').exists(),
      ).toBe(false);
      const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
      expect(srcdoc).toContain(content);
      expect(wrapper.props("block").content).toBe(content);
    },
  );

  it("caps min-width and fixed widths so a centered 900px table fits a 600px column", () => {
    const content =
      '<table width="900" align="center" style="min-width:900px;margin:0 auto"><tr><td width="900">Cost</td></tr></table>';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(wrapper.find("iframe").exists()).toBe(true);
    expect(srcdoc).toContain('width="900"');
    expect(srcdoc).toContain("min-width:900px");
    expect(srcdoc).toContain("margin:0 auto");
    expect(srcdoc).toContain("min-width:0!important");
    expect(srcdoc).toContain("table{max-width:100%!important");
    expect(srcdoc).toContain("td,th{min-width:0!important}");
    // Narrower declared widths are kept: nothing forces width:100% or width:auto.
    expect(srcdoc).not.toMatch(/[{;]width:100%!important/);
    expect(srcdoc).not.toMatch(/[{;]width:auto!important/);
    expect(srcdoc).not.toMatch(/margin-left:\s*-/);
    expect(srcdoc).not.toContain("left:-");
    expectPreviewStyles(srcdoc);
    expect(wrapper.props("block").content).toBe(content);
  });
});

function expectPreviewStyles(srcdoc: string): void {
  expect(srcdoc).toContain("html,body{margin:0;padding:0}");
  expect(srcdoc).toContain("box-sizing:border-box");
  expect(srcdoc).toContain("max-width:100%");
  expect(srcdoc).toContain("overflow-wrap:anywhere");
  expect(srcdoc).toContain(
    "table{max-width:100%!important;min-width:0!important}",
  );
  expect(srcdoc).toContain(
    "img{max-width:100%!important;min-width:0!important;height:auto}",
  );
  expect(srcdoc).not.toContain("overflow:hidden");
  expect(srcdoc).not.toContain("overflow: hidden");
}
