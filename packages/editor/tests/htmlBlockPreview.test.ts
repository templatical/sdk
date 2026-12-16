// @vitest-environment happy-dom
import "./dom-stubs";
import { computed, ref } from "vue";
import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import {
  createHtmlBlock,
  SYNTAX_PRESETS,
  type SyntaxPreset,
} from "@templatical/types";
import enTranslations from "../src/i18n/locales/en";
import {
  HTML_BLOCK_PREVIEW_KEY,
  MERGE_TAG_SYNTAX_KEY,
  MERGE_TAGS_KEY,
  TRANSLATIONS_KEY,
  USE_MERGE_TAG_SAMPLES_KEY,
} from "../src/keys";
import HtmlBlock from "../src/components/blocks/HtmlBlock.vue";
import { expectLinear } from "./helpers/expectLinear";

function mountHtmlBlock(opts: {
  // Stored or imported JSON can hold a non-string here.
  content: unknown;
  preview: boolean;
  useSamples?: boolean;
  syntax?: SyntaxPreset;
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
        [MERGE_TAG_SYNTAX_KEY as symbol]: opts.syntax ?? SYNTAX_PRESETS.liquid,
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

  it("does not parse HTML while preview is disabled", () => {
    const parse = vi
      .spyOn(DOMParser.prototype, "parseFromString")
      .mockImplementation(() => {
        throw new Error("HTML parsing is unavailable");
      });
    try {
      const wrapper = mountHtmlBlock({ content: "<p>Hi</p>", preview: false });
      expect(wrapper.find("iframe").exists()).toBe(false);
      expect(wrapper.text()).toContain(enTranslations.html.preview);
      expect(parse).not.toHaveBeenCalled();
    } finally {
      parse.mockRestore();
    }
  });

  it("uses the static placeholder above the 100,000-character preview limit without scanning or parsing", () => {
    const parse = vi.spyOn(DOMParser.prototype, "parseFromString");
    const source = vi.fn(() => "\\[\\[.+?\\]\\]");
    const logic = /<%.*?%>/g;
    const value = /\[\[.+?\]\]/g;
    Object.defineProperty(value, "source", { get: source });
    try {
      const wrapper = mountHtmlBlock({
        content: "x".repeat(100_001),
        preview: true,
        syntax: { value, logic },
      });
      expect(wrapper.find("iframe").exists()).toBe(false);
      expect(wrapper.text()).toContain(enTranslations.html.preview);
      expect(source).not.toHaveBeenCalled();
      expect(parse).not.toHaveBeenCalled();
    } finally {
      parse.mockRestore();
    }
  });

  it("previews content at the 100,000-character limit", () => {
    const content = `<p>${"x".repeat(99_993)}</p>`;
    expect(content.length).toBe(100_000);
    const wrapper = mountHtmlBlock({ content, preview: true });
    expect(wrapper.get("iframe").attributes("srcdoc")).toContain(content);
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

  it("keeps default paragraph margins inside the measured body", () => {
    const wrapper = mountHtmlBlock({
      content: "<p>Visible</p>",
      preview: true,
    });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    const doc = new DOMParser().parseFromString(srcdoc, "text/html");
    expect(doc.head.querySelector("style")?.textContent).toContain(
      "body{display:flow-root}",
    );
    expect(doc.body.querySelector("p")?.textContent).toBe("Visible");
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

  it("measures height without hiding viewport-dependent content", async () => {
    const content =
      "<style>@media(max-height:1px){p{display:none}}</style><p>Visible</p>";
    const wrapper = mountHtmlBlock({ content, preview: true });
    const iframe = wrapper.get("iframe");
    const el = iframe.element as HTMLIFrameElement;
    Object.defineProperty(el, "contentDocument", {
      configurable: true,
      get() {
        const viewport = parseFloat(el.style.height) || 0;
        const visibleHeight = viewport <= 1 ? 0 : 48;
        return {
          body: { scrollHeight: visibleHeight },
          documentElement: { scrollHeight: Math.max(viewport, visibleHeight) },
        };
      },
    });
    await iframe.trigger("load");
    expect(el.style.height).toBe("48px");
    await wrapper.setProps({
      block: createHtmlBlock({ content: `${content} ` }),
    });
    expect(el.style.height).not.toBe("0px");
    await iframe.trigger("load");
    expect(el.style.height).toBe("48px");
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

  it("disconnects the observer when content becomes logic-only", async () => {
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect = disconnect;
      },
    );
    try {
      const wrapper = mountHtmlBlock({ content: "<p>Hi</p>", preview: true });
      Object.defineProperty(wrapper.get("iframe").element, "contentDocument", {
        value: {
          body: { scrollHeight: 40 },
          documentElement: { scrollHeight: 40 },
        },
      });
      await wrapper.get("iframe").trigger("load");
      await wrapper.setProps({
        block: createHtmlBlock({ content: "{% if x %}" }),
      });
      expect(disconnect).toHaveBeenCalledTimes(1);
      expect(wrapper.find("iframe").exists()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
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
    ["a Liquid comment", "{% comment %}not shown{% endcomment %}"],
    ["a multiline Liquid comment", "{% comment %}\n  hidden\n{% endcomment %}"],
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
      "{% comment %}hidden note{% endcomment %}",
      "<p>Hi {{first_name}}</p>",
      "</div>",
    ].join("");
    const wrapper = mountHtmlBlock({
      content,
      preview: true,
      useSamples: true,
    });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(
      new DOMParser()
        .parseFromString(srcdoc, "text/html")
        .body.querySelector("table")?.textContent,
    ).toBe("Net10");
    expect(srcdoc).toContain("<p>Hi Ada</p>");
    expect(srcdoc).not.toContain("{%");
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
    const content = `${markup}{% set x = 1 %}{% comment %}note{% endcomment %}`;
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain(markup);
    expect(srcdoc).not.toContain("{%");
    expect(srcdoc).not.toContain("note");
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
    ["liquid", SYNTAX_PRESETS.liquid, "{% if enabled %}", "{% endif %}"],
    ["handlebars", SYNTAX_PRESETS.handlebars, "{{#if enabled}}", "{{/if}}"],
    ["mailchimp", SYNTAX_PRESETS.mailchimp, "*|IF:ENABLED|*", "*|END:IF|*"],
    [
      "ampscript",
      SYNTAX_PRESETS.ampscript,
      "%%[ IF enabled ]%%",
      "%%[ ENDIF ]%%",
    ],
    [
      "custom",
      { value: /\[\[.+?\]\]/g, logic: /<%\s*(\w+).*?%>/g },
      "<% if enabled %>",
      "<% endif %>",
    ],
  ] as const)(
    "strips %s logic using the configured syntax",
    (_name, syntax, open, close) => {
      const content = `${open}<p>Visible</p>${close}`;
      const wrapper = mountHtmlBlock({ content, preview: true, syntax });
      const doc = new DOMParser().parseFromString(
        wrapper.get("iframe").attributes("srcdoc") ?? "",
        "text/html",
      );
      expect(doc.body.textContent).toBe("Visible");
      expect(wrapper.props("block").content).toBe(content);
    },
  );

  it("keeps logic-looking text inside value tokens", () => {
    const content =
      '<p>{{ "{% if hidden %}" }}</p>{% if enabled %}<b>Visible</b>{% endif %}';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain('{{ "{% if hidden %}" }}');
    expect(srcdoc).toContain("<b>Visible</b>");
    expect(srcdoc).not.toContain("{% if enabled %}");
  });

  it("keeps a custom value when its logic pattern matches the same token", () => {
    const syntax = { value: /\[\[.+?\]\]/g, logic: /\[\[.+?\]\]/g };
    const content = "<p>[[name]]</p>";
    const wrapper = mountHtmlBlock({ content, preview: true, syntax });
    expect(wrapper.get("iframe").attributes("srcdoc")).toContain(content);
  });

  it("keeps a logic-shaped span that would cross a custom value", () => {
    const syntax = { value: /\[\[.+?\]\]/g, logic: /\{#[\s\S]*?#\}/g };
    const content = "<p>{#before [[name]] after#}Visible</p>{#remove#}";
    const wrapper = mountHtmlBlock({ content, preview: true, syntax });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("{#before [[name]] after#}Visible");
    expect(srcdoc).not.toContain("{#remove#}");
  });

  it.each([
    ["liquid", SYNTAX_PRESETS.liquid, "{{name}}", "{% if show %}"],
    ["handlebars", SYNTAX_PRESETS.handlebars, "{{name}}", "{{#if show}}"],
    ["mailchimp", SYNTAX_PRESETS.mailchimp, "*|NAME|*", "*|IF:SHOW|*"],
    ["ampscript", SYNTAX_PRESETS.ampscript, "%%=name=%%", "%%[ IF show ]%%"],
  ] as const)(
    "keeps %s values and hides logic",
    (_name, syntax, value, logic) => {
      const wrapper = mountHtmlBlock({
        content: `<p>${value}</p>${logic}`,
        preview: true,
        syntax,
      });
      const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
      expect(srcdoc).toContain(`<p>${value}</p>`);
      expect(srcdoc).not.toContain(logic);
    },
  );

  it("hides Handlebars block tags while keeping double and triple values", () => {
    const content = "{{#if x}}<p>{{name}} {{{raw}}}</p>{{/if}}";
    const wrapper = mountHtmlBlock({
      content,
      preview: true,
      syntax: SYNTAX_PRESETS.handlebars,
    });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>{{name}} {{{raw}}}</p>");
    expect(srcdoc).not.toContain("{{#if x}}");
    expect(srcdoc).not.toContain("{{/if}}");
  });

  it("keeps a logic opener inside a value token before a real logic tag", () => {
    const content = '{{ "{%" }}{% if enabled %}<p>Visible</p>{% endif %}';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain('{{ "{%" }}');
    expect(srcdoc).toContain("<p>Visible</p>");
    expect(srcdoc).not.toContain("{% if enabled %}");
  });

  it("keeps markup after a quoted logic opener inside a Liquid tag", () => {
    const content = '{% assign text = "{%" %}<p>Visible</p>';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>Visible</p>");
    expect(srcdoc).not.toContain("assign text");
  });

  it("continues past an invalid Liquid opener to a valid statement", () => {
    const content = "{%  %}{% if enabled %}<p>Visible</p>";
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("{%  %}<p>Visible</p>");
    expect(srcdoc).not.toContain("{% if enabled %}");
  });

  it("removes a Liquid comment body but leaves raw content", () => {
    const content =
      "{% comment %}<p>Hidden</p>{% endcomment %}{% raw %}<p>{% if literal %}Visible{% endif %}</p>{% endraw %}";
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).not.toContain("Hidden");
    expect(srcdoc).toContain("<p>{% if literal %}Visible{% endif %}</p>");
  });

  it("removes a nested Liquid comment through its outer closer", () => {
    const content =
      "{% comment %}outer {% comment %}inner{% endcomment %}still hidden{% endcomment %}<p>Visible</p>";
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>Visible</p>");
    expect(srcdoc).not.toContain("still hidden");
    expect(srcdoc).not.toContain("endcomment");
  });

  it("does not count a quoted comment opener inside a Liquid tag", () => {
    const content =
      '{% comment %}{% assign x = "{% comment %}" %}hidden{% endcomment %}<p>Visible</p>';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>Visible</p>");
    expect(srcdoc).not.toContain("hidden");
  });

  it("hides an unclosed Liquid comment through the end of the block", () => {
    const wrapper = mountHtmlBlock({
      content: "{% comment %}hidden {% comment %}still hidden",
      preview: true,
    });
    expect(wrapper.find("iframe").exists()).toBe(false);
    expect(wrapper.get('[data-testid="html-logic-placeholder"]').text()).toBe(
      enTranslations.html.logicOnly,
    );
  });

  it("keeps Mailchimp value tokens around HTML", () => {
    const content = "<p>*|FNAME|*</p><p>Hi</p><p>*|LNAME|*</p>";
    const wrapper = mountHtmlBlock({
      content,
      preview: true,
      syntax: SYNTAX_PRESETS.mailchimp,
    });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain(content);
    expect(
      wrapper.find('[data-testid="html-logic-placeholder"]').exists(),
    ).toBe(false);
  });

  it("keeps Sample mode substitution for value tokens inside and outside raw", () => {
    const content =
      "{% raw %}<p>{{first_name}}</p>{% endraw %}<p>{{first_name}}</p>";
    const wrapper = mountHtmlBlock({
      content,
      preview: true,
      useSamples: true,
    });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>Ada</p><p>Ada</p>");
    expect(wrapper.props("block").content).toBe(content);
  });

  it("drops a Liquid comment body with a malformed tag-like sequence", () => {
    const content =
      '{% comment %}hidden {% example " %}{% endcomment %}<p>Visible</p>';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("<p>Visible</p>");
    expect(srcdoc).not.toContain("hidden");
    expect(srcdoc).not.toContain("endcomment");
  });

  it("keeps noscript fallback content in the preview", () => {
    const content = "<noscript><p>Visible fallback</p></noscript>";
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain("Visible fallback");
    expect(
      wrapper.find('[data-testid="html-logic-placeholder"]').exists(),
    ).toBe(false);
  });

  it("uses body content for visibility and excludes document metadata", () => {
    const content =
      "<html><head><title>Metadata</title><style>body{color:red}</style></head><body>{% assign x = 1 %}</body></html>";
    const wrapper = mountHtmlBlock({ content, preview: true });
    expect(wrapper.find("iframe").exists()).toBe(false);
    expect(wrapper.get('[data-testid="html-logic-placeholder"]').text()).toBe(
      enTranslations.html.logicOnly,
    );
  });

  it("ignores script and style text inside the parsed body", () => {
    const content =
      "<body><style>.x{color:red}</style><script>hidden()</script>{% assign x = 1 %}</body>";
    const wrapper = mountHtmlBlock({ content, preview: true });
    expect(wrapper.find("iframe").exists()).toBe(false);
    expect(wrapper.get('[data-testid="html-logic-placeholder"]').text()).toBe(
      enTranslations.html.logicOnly,
    );
  });

  it("keeps an empty element with visible styling", () => {
    const content = '<div style="height:20px;background:red"></div>';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    expect(srcdoc).toContain(content);
    expect(
      wrapper.find('[data-testid="html-logic-placeholder"]').exists(),
    ).toBe(false);
  });

  it.each([
    '<div style="height:20px;background-color:red"></div>',
    '<div style="border:2px solid red"></div>',
    '<div style="border-top:2px solid red;padding-top:8px"></div>',
    '<div style="border-top:2px solid red"></div>',
    '<body style="height:20px;background-color:red"></body>',
  ])(
    "keeps painted empty elements with parsed inline styles: %s",
    (content) => {
      const wrapper = mountHtmlBlock({ content, preview: true });
      expect(wrapper.find("iframe").exists()).toBe(true);
      expect(
        wrapper.find('[data-testid="html-logic-placeholder"]').exists(),
      ).toBe(false);
    },
  );

  it("strips value-heavy previews with linear growth", () => {
    const make = (n: number) => `{{first_name}}`.repeat(n);
    const original = mountHtmlBlock({ content: make(1000), preview: true });
    expect(original.get("iframe").attributes("srcdoc")).toContain(make(1000));
    original.unmount();
    expectLinear((n) => {
      const content = make(n);
      return () => mountHtmlBlock({ content, preview: true }).unmount();
    }, 1000);
  }, 30_000);

  it("strips value-heavy custom syntax previews with linear growth", () => {
    const syntax = { value: /\[\[.+?\]\]/g, logic: /<%\s*(\w+).*?%>/g };
    const make = (n: number) => `[[name]]`.repeat(n);
    const original = mountHtmlBlock({
      content: make(300),
      preview: true,
      syntax,
    });
    expect(original.get("iframe").attributes("srcdoc")).toContain(make(300));
    original.unmount();
    expectLinear((n) => {
      const content = make(n);
      return () => mountHtmlBlock({ content, preview: true, syntax }).unmount();
    }, 300);
  }, 30_000);

  it("strips logic-heavy previews with linear growth", () => {
    const make = (n: number) => "{% set x = 1 %}".repeat(n) + "{{first_name}}";
    const original = mountHtmlBlock({ content: make(1000), preview: true });
    expect(original.get("iframe").attributes("srcdoc")).toContain(
      "{{first_name}}",
    );
    original.unmount();
    expectLinear((n) => {
      const content = make(n);
      return () => mountHtmlBlock({ content, preview: true }).unmount();
    }, 1000);
  }, 30_000);

  it("scans an unclosed Liquid comment with many openers in linear time", () => {
    const make = (n: number) => `{% comment %}${'{% unclosed "'.repeat(n)}`;
    const original = mountHtmlBlock({ content: make(500), preview: true });
    expect(original.find("iframe").exists()).toBe(false);
    original.unmount();
    expectLinear((n) => {
      const content = make(n);
      return () => mountHtmlBlock({ content, preview: true }).unmount();
    }, 500);
  }, 30_000);

  it("scans successful Liquid ends after protected value openers in linear time", () => {
    const make = (n: number) => '{{ "{%" }}'.repeat(n) + '<p>"</p>{% endif %}';
    expectLinear((n) => {
      const content = make(n);
      return () => mountHtmlBlock({ content, preview: true }).unmount();
    }, 400);
  }, 30_000);

  it("scans overlapping custom value and logic patterns in linear time", () => {
    const syntax = { value: /\[\[.+?\]\]/g, logic: /\[\[.+?\]\]/g };
    const make = (n: number) => "[[name]]".repeat(n);
    expectLinear((n) => {
      const content = make(n);
      return () => mountHtmlBlock({ content, preview: true, syntax }).unmount();
    }, 400);
  }, 30_000);

  it("keeps content when a custom logic regex has an empty match", () => {
    const content = "<p>Visible</p>";
    const wrapper = mountHtmlBlock({
      content,
      preview: true,
      syntax: { value: /\[\[.+?\]\]/g, logic: /(?:)/g },
    });
    expect(wrapper.get("iframe").attributes("srcdoc")).toContain(content);
  });

  it.each([/(?:)/gu, /(?:)/gv])(
    "keeps a full emoji after a Unicode empty logic match (%s)",
    (logic) => {
      const content = "<p>😀</p>";
      const wrapper = mountHtmlBlock({
        content,
        preview: true,
        syntax: { value: /\[\[.+?\]\]/g, logic },
      });
      expect(wrapper.get("iframe").attributes("srcdoc")).toContain(content);
    },
  );

  it("puts base styles in the real head despite markup in a comment", () => {
    const content =
      "<!-- <head>decoy</head> --><table><tr><td>Visible</td></tr></table>";
    const wrapper = mountHtmlBlock({ content, preview: true });
    const doc = new DOMParser().parseFromString(
      wrapper.get("iframe").attributes("srcdoc") ?? "",
      "text/html",
    );
    expect(doc.head.querySelector("style")?.textContent).toContain(
      "table{max-width:100%!important",
    );
    expect(doc.body.querySelector("table")?.textContent).toBe("Visible");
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

  it("normalizes inline important minimum widths in the preview copy", () => {
    const content =
      '<table style="min-width:900px!important;width:500px"><tr><th style="min-width:900px!important">Heading</th><td style="min-width:900px!important"><img style="min-width:900px!important;width:200px" src="x"></td></tr></table>';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    const doc = new DOMParser().parseFromString(srcdoc, "text/html");
    for (const element of doc.querySelectorAll("table,td,th,img")) {
      expect((element as HTMLElement).style.minWidth).toBe("0px");
      expect(
        (element as HTMLElement).style.getPropertyPriority("min-width"),
      ).toBe("important");
    }
    expect((doc.querySelector("table") as HTMLElement).style.width).toBe(
      "500px",
    );
    expect((doc.querySelector("img") as HTMLElement).style.width).toBe("200px");
    expect(wrapper.props("block").content).toBe(content);
  });

  it("caps inline important maximum widths without widening narrower bounds", () => {
    const content =
      '<table style="width:900px;max-width:none!important"><tr><td>Wide</td></tr></table><table style="max-width:240px!important"><tr><td>Narrow</td></tr></table><img src="x" style="width:900px;max-width:900px!important">';
    const wrapper = mountHtmlBlock({ content, preview: true });
    const srcdoc = wrapper.get("iframe").attributes("srcdoc") ?? "";
    const doc = new DOMParser().parseFromString(srcdoc, "text/html");
    const [wide, narrow] = doc.querySelectorAll("table");
    const image = doc.querySelector("img") as HTMLElement;
    expect(wide.style.maxWidth).toBe("100%");
    expect(narrow.style.maxWidth).toBe("min(100%, 240px)");
    expect(image.style.maxWidth).toBe("min(100%, 900px)");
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
