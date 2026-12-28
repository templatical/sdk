import { describe, expect, it } from "vitest";
import {
  toTableCellHtml,
} from "../src/internal";
import { expectLinear } from "./helpers/expectLinear";

describe("toTableCellHtml", () => {
  it.each([
    ["plain text", "a &amp; b", "a &amp; b"],
    [
      "inline marks",
      "<b>B</b><strong>S</strong><em>E</em><i>I</i><u>U</u><s>S</s><sub>1</sub><sup>2</sup>",
      "<b>B</b><strong>S</strong><em>E</em><i>I</i><u>U</u><s>S</s><sub>1</sub><sup>2</sup>",
    ],
    ["a line break", "One<br/>Two<BR>Three", "One<br>Two<br>Three"],
    [
      "a merge-tag span",
      '<span data-merge-tag="{{ x }}" data-label="X" class="chip">X</span>',
      '<span data-merge-tag="{{ x }}" data-label="X">X</span>',
    ],
    [
      "a logic-tag span",
      "<span data-logic-merge-tag='{% if a %}'>IF</span>",
      '<span data-logic-merge-tag="{% if a %}">IF</span>',
    ],
    [
      "a styled span",
      '<span style="color: red; font-family: &quot;A&quot;">r</span>',
      '<span style="color: red; font-family: &quot;A&quot;">r</span>',
    ],
    [
      "a link",
      '<a href="https://e.com/?a=1&amp;b=2" target="_blank" onclick="x()">L</a>',
      '<a href="https://e.com/?a=1&amp;b=2" target="_blank">L</a>',
    ],
    [
      "a highlight",
      '<mark data-color="#ff0" style="background-color: #ff0">h</mark>',
      '<mark style="background-color: #ff0" data-color="#ff0">h</mark>',
    ],
  ])("keeps %s", (_name, input, expected) => {
    expect(toTableCellHtml(input)).toEqual({
      html: expected,
      flattened: false,
    });
  });

  it.each([
    ["paragraphs as lines", "<p>One</p>\n  <p>Two</p>", "One<br>Two"],
    [
      "headings and list items as lines",
      "<h3>T</h3><ul><li>a</li><li>b</li></ul>",
      "T<br>a<br>b",
    ],
    [
      "a nested table, a line per cell",
      "x<table><tr><td>a</td><td>b</td></tr></table>",
      "x<br>a<br>b",
    ],
    [
      "unknown elements, keeping their text",
      '<font color="red">r</font> <img src="x.png"> t',
      "r  t",
    ],
    [
      "scripts and styles with their content",
      "a<script>alert(1)</script><style>p{}</style>b",
      "ab",
    ],
    [
      "strike and del as s",
      "<strike>a</strike><del>b</del>",
      "<s>a</s><s>b</s>",
    ],
    ["a self-closing inline tag", "<span/>x", "x"],
  ])("flattens %s", (_name, input, expected) => {
    expect(toTableCellHtml(input)).toEqual({ html: expected, flattened: true });
  });

  it.each([
    ["an unclosed inline tag", "<b>bold", "<b>bold</b>"],
    ["a stray closing tag", "a</b>b", "ab"],
    ["crossed tags", "<b><i>x</b>y</i>", "<b><i>x</i></b>y"],
    [
      "a < that starts no tag, kept as written",
      "1 < 2 and 3 <4",
      "1 < 2 and 3 <4",
    ],
    ["a tag that never closes", "a <b x", "a &lt;b x"],
    ["a comment", "a<!-- note -->b<!-- open", "ab"],
  ])("repairs %s", (_name, input, expected) => {
    expect(toTableCellHtml(input).html).toBe(expected);
  });

  it("unwraps a single block around the cell without counting it as flattened", () => {
    expect(toTableCellHtml("<div><p>x <b>y</b></p></div>")).toEqual({
      html: "x <b>y</b>",
      flattened: false,
    });
  });

  it("adds no line break before the first text when only empty markup came first", () => {
    expect(toTableCellHtml("<b></b><p>x</p><p>y</p>").html).toBe(
      "<b></b>x<br>y",
    );
  });

  it("drops a script after text whose lowercase is longer, keeping what follows", () => {
    expect(
      toTableCellHtml("İ".repeat(20) + "<SCRIPT>x</script>safe").html,
    ).toBe("İ".repeat(20) + "safe");
  });

  it("drops an unsafe link address and keeps the link text", () => {
    expect(
      toTableCellHtml('<a href="javascript:alert(1)" title="t">Open</a>'),
    ).toEqual({ html: '<a title="t">Open</a>', flattened: true });
  });

  it.each([
    [
      "a comparison without spaces",
      "<b>{% if a<b %}Yes{% endif %}</b>",
      "<b>{% if a<b %}Yes{% endif %}</b>",
    ],
    ["a merge tag with a <", "x {{ a<b }} y", "x {{ a<b }} y"],
    [
      "a comment token",
      "{# <i>note</i> #}<i>z</i>",
      "{# <i>note</i> #}<i>z</i>",
    ],
  ])("keeps %s inside its token as text", (_name, input, expected) => {
    expect(toTableCellHtml(input)).toEqual({
      html: expected,
      flattened: false,
    });
  });

  it("checks a tag that closes inside a token like any other", () => {
    expect(toTableCellHtml("{# <img src=x onerror=alert(1)> #}")).toEqual({
      html: "{#  #}",
      flattened: true,
    });
    expect(
      toTableCellHtml('{{ <a href="javascript:alert(1)">x</a> }}'),
    ).toEqual({ html: "{{ <a>x</a> }}", flattened: true });
  });

  it.each([
    [
      "a lone < before an image with a handler, which is dropped first",
      "{% if a<b %} <img onerror=x> {# #}",
      { html: "{% if a<b %}  {# #}", flattened: true },
    ],
    [
      "a > after the token, which closes nothing inside it",
      "{{ a<b }} text > more",
      { html: "{{ a<b }} text > more", flattened: false },
    ],
    [
      "a comparison with both < and > inside a token, read as a tag",
      "{% if a<b and c>d %}",
      { html: "{% if a<b>d %}</b>", flattened: false },
    ],
    [
      "a javascript: link inside a token, its text kept",
      '{# <a href="javascript:x">y</a> #}',
      { html: "{# <a>y</a> #}", flattened: true },
    ],
    [
      "an image with a handler inside a token",
      "{# <img onerror=x> #}",
      { html: "{#  #}", flattened: true },
    ],
  ])("filters %s", (_name, input, expected) => {
    expect(toTableCellHtml(input)).toEqual(expected);
  });

  it.each([
    [
      "an unknown element whose > comes after the token",
      "{# <img src=x onerror=alert(1) #}>",
      { html: "{# &lt;img src=x onerror=alert(1) #}>", flattened: true },
    ],
    [
      "a kept element with a handler whose > comes after the token",
      "{{ a<b onclick=x }}>",
      { html: "{{ a&lt;b onclick=x }}>", flattened: true },
    ],
    [
      "a handler that a dropped element's > used to hide",
      "{% if a<b %}<x> onclick=alert(1)>",
      { html: "{% if a&lt;b %} onclick=alert(1)>", flattened: true },
    ],
    [
      "a handler with no > left in the cell, which the closing tags end",
      "<i>{{ <b }} onclick=alert(1)//",
      { html: "<i>{{ &lt;b }} onclick=alert(1)//</i>", flattened: true },
    ],
    [
      "a quoted > that ends the scan early before a handler",
      '{{ a<b }}title="x>" onclick=alert(1)>',
      { html: '{{ a&lt;b }}title="x>" onclick=alert(1)>', flattened: true },
    ],
    [
      "a tag whose quoted value hides a later handler",
      '{# <b title=" #}>text" onmouseover=alert(1)>',
      {
        html: '{# &lt;b title=" #}>text" onmouseover=alert(1)>',
        flattened: true,
      },
    ],
    [
      "a kept element with a link whose > comes after the token",
      "{{ a<a href=x }}>",
      { html: "{{ a&lt;a href=x }}>", flattened: true },
    ],
  ])("escapes %s", (_name, input, expected) => {
    expect(toTableCellHtml(input)).toEqual(expected);
  });

  it.each([
    ["a spaced comparison", "{{ a < b }} x>", "{{ a < b }} x>"],
    ["a closing tag", "{{ a</b }} x>", "{{ a</b }} x>"],
  ])("keeps %s in a token before a later >", (_name, input, expected) => {
    expect(toTableCellHtml(input).html).toBe(expected);
  });

  it("keeps a comparison whose would-be tag is a harmless element", () => {
    expect(toTableCellHtml("<b>{% if a<b %}Yes{% endif %}</b>")).toEqual({
      html: "<b>{% if a<b %}Yes{% endif %}</b>",
      flattened: false,
    });
  });

  it("reads tags normally after a token opener that never closes", () => {
    expect(toTableCellHtml("{{ a <b>x</b>").html).toBe("{{ a <b>x</b>");
  });

  it("leaves a closing tag intact after a kept <", () => {
    expect(toTableCellHtml("<b><</b>after").html).toBe("<b><</b>after");
  });

  it("escapes a kept < that a dropped element would join into a tag", () => {
    expect(toTableCellHtml("<<x>img src=x onerror=alert(1)>").html).toBe(
      "&lt;img src=x onerror=alert(1)>",
    );
    expect(toTableCellHtml("1 <<x> 2").html).toBe("1 < 2");
  });

  it.each([
    ["a styled paragraph", '<p style="color:red">Red</p>'],
    ["a style on bold", '<b style="color:red">Red</b>'],
  ])("reports %s as flattened", (_name, input) => {
    expect(toTableCellHtml(input).flattened).toBe(true);
  });

  it("keeps an unstyled wrapper, an empty style and a styled span lossless", () => {
    expect(toTableCellHtml('<p style=" ">x <b>y</b></p>').flattened).toBe(
      false,
    );
    expect(toTableCellHtml('<span style="color:red">r</span>').flattened).toBe(
      false,
    );
  });

  it("drops a stray closing tag of a dropped element", () => {
    expect(toTableCellHtml("a</script>b")).toEqual({
      html: "ab",
      flattened: true,
    });
  });

  it("drops a script whose close tag is missing, and everything after it", () => {
    expect(toTableCellHtml("a<script>b")).toEqual({
      html: "a",
      flattened: true,
    });
  });

  // One test per input, so each linear check gets its own time budget.
  it.each([
    ["unclosed scripts", (n: number) => "<script>".repeat(n)],
    ["tags that never close", (n: number) => "<a".repeat(n)],
    ["open inline tags", (n: number) => "<b>".repeat(n)],
    ["paragraphs", (n: number) => "<p>x".repeat(n)],
    ["stray closing tags", (n: number) => "</i>".repeat(n)],
    [
      "open tags then unmatched closes",
      (n: number) => "<b>".repeat(n) + "</i>".repeat(n),
    ],
    ["unclosed token openers", (n: number) => "{{ <b>".repeat(n)],
    ["closed tokens", (n: number) => "{% a<b %}x".repeat(n)],
    [
      "unclosed tags inside one token",
      (n: number) => "{{ " + "<a".repeat(n) + " }}",
    ],
    [
      "risky tags crossing a token end",
      (n: number) => "{{ " + "<b onx ".repeat(n) + " }}>",
    ],
  ])("runs in linear time on %s", (_name, build) => {
    expectLinear((n) => {
      const input = build(n);
      return () => toTableCellHtml(input);
    }, 2000);
  });
});
