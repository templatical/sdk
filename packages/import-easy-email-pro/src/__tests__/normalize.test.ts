import { describe, expect, it } from "vitest";
import {
  buildVariableTable,
  contextFromPage,
  hasNodeContent,
  isUnset,
  logicExpression,
  readAttr,
  substituteVars,
  unwrapDocument,
  withWidgetInput,
} from "../normalize";
import type { EasyEmailProNode } from "../types";

describe("isUnset", () => {
  it("treats null as unset", () => {
    expect(isUnset(null)).toBe(true);
  });
  it("treats empty string as unset", () => {
    expect(isUnset("")).toBe(true);
  });
  it("treats url() as unset", () => {
    expect(isUnset("url()")).toBe(true);
  });
  it("treats transparent as unset", () => {
    expect(isUnset("transparent")).toBe(true);
  });
  it("treats undefined as unset", () => {
    expect(isUnset(undefined)).toBe(true);
  });
  it("treats leftover $var as unset", () => {
    expect(isUnset("$var(missing)")).toBe(true);
  });
  it("keeps a real colour", () => {
    expect(isUnset("#8C9A80")).toBe(false);
  });
  it("keeps 0", () => {
    expect(isUnset(0)).toBe(false);
  });
});

describe("source logic helpers", () => {
  it("describes condition and iteration shapes", () => {
    expect(logicExpression({ condition: { field: "vip" } })).toBe(
      '{"field":"vip"}',
    );
    expect(logicExpression({ iteration: "products" })).toBe("products");
    expect(logicExpression({ iteration: { dataSource: "items" } })).toBe(
      "items",
    );
    expect(logicExpression({ iteration: { count: 2 } })).toBe('{"count":2}');
  });

  it("distinguishes empty children from typed or text content", () => {
    expect(hasNodeContent({ type: "standard-paragraph" })).toBe(false);
    expect(hasNodeContent({ children: [{ text: "   " }] })).toBe(false);
    expect(hasNodeContent({ children: [{ type: "placeholder" }] })).toBe(false);
    expect(hasNodeContent({ children: [{ type: "" }] })).toBe(false);
    expect(hasNodeContent({ children: [{ text: "Hello" }] })).toBe(true);
    expect(hasNodeContent({ children: [{ type: "standard-column" }] })).toBe(
      true,
    );
    // A node that converts from its own attributes or data is never empty.
    expect(hasNodeContent({ type: "custom-card", children: [] })).toBe(true);
    expect(hasNodeContent({ type: "standard-table2", children: [] })).toBe(
      true,
    );
    expect(hasNodeContent({ type: "standard-section", children: [] })).toBe(
      false,
    );
  });
});

describe("substituteVars", () => {
  it("leaves references over the expansion budget unresolved", () => {
    const large = "x".repeat(10_000);
    expect(substituteVars("$var(name)".repeat(10), { name: large })).toEqual({
      value: large.repeat(6) + "$var(name)".repeat(4),
      resolved: 6,
      unresolved: 4,
    });
  });
  it("counts the literal text after a reference against the budget", () => {
    const tail = "y".repeat(65_520);
    expect(substituteVars(`$var(x)${tail}`, { x: "a".repeat(16) })).toEqual({
      value: "a".repeat(16) + tail,
      resolved: 1,
      unresolved: 0,
    });
    expect(substituteVars(`$var(x)${tail}`, { x: "a".repeat(17) })).toEqual({
      value: `$var(x)${tail}`,
      resolved: 0,
      unresolved: 1,
    });
  });
  const vars = { "primary-color": "#8C9A80" };
  it("replaces $var(name)", () => {
    expect(substituteVars("$var(primary-color)", vars)).toEqual({
      value: "#8C9A80",
      resolved: 1,
      unresolved: 0,
    });
  });
  it("leaves unknown $var marked unresolved", () => {
    expect(substituteVars("$var(nope)", vars)).toEqual({
      value: "$var(nope)",
      resolved: 0,
      unresolved: 1,
    });
  });
  it("passes through a plain colour", () => {
    expect(substituteVars("#fff", vars)).toEqual({
      value: "#fff",
      resolved: 0,
      unresolved: 0,
    });
  });
  it("counts mixed tokens in one string", () => {
    expect(substituteVars("$var(primary-color) and $var(nope)", vars)).toEqual({
      value: "#8C9A80 and $var(nope)",
      resolved: 1,
      unresolved: 1,
    });
  });
});

describe("readAttr cascade", () => {
  const page: EasyEmailProNode = {
    type: "page",
    data: {
      globalAttributes: {
        "font-family": "Arial, sans-serif",
        color: "#111111",
      },
      blockAttributes: { "standard-paragraph": { color: "#FFFFFF" } },
      categoryAttributes: { BUTTON: { "padding-right": "25px" } },
    },
    attributes: {},
    children: [],
  };
  const ctx = contextFromPage(page);

  it("reads element attributes first", () => {
    const node: EasyEmailProNode = {
      type: "standard-paragraph",
      attributes: { color: "#000000" },
    };
    expect(readAttr(node, "color", ctx)).toBe("#000000");
  });

  it("falls through to blockAttributes", () => {
    const node: EasyEmailProNode = {
      type: "standard-paragraph",
      attributes: {},
    };
    expect(readAttr(node, "color", ctx)).toBe("#FFFFFF");
  });

  it("falls through to categoryAttributes via the type map", () => {
    const node: EasyEmailProNode = {
      type: "standard-button",
      attributes: {},
    };
    expect(readAttr(node, "padding-right", ctx)).toBe("25px");
  });

  it("puts standard-text in the TEXT category", () => {
    const withText = contextFromPage({
      type: "page",
      data: { categoryAttributes: { TEXT: { "line-height": "1.5" } } },
      attributes: {},
      children: [],
    });
    const node: EasyEmailProNode = { type: "standard-text", attributes: {} };
    expect(readAttr(node, "line-height", withText)).toBe("1.5");
  });

  it("falls through to globalAttributes", () => {
    const node: EasyEmailProNode = {
      type: "standard-paragraph",
      attributes: {},
    };
    expect(readAttr(node, "font-family", ctx)).toBe("Arial, sans-serif");
  });

  it("resolves $var from the page variable table", () => {
    const withVars: EasyEmailProNode = {
      ...page,
      data: {
        ...(page.data as object),
        variables: [{ name: "primary-color", value: "#8C9A80", type: "color" }],
      },
      attributes: { "background-color": "$var(primary-color)" },
    };
    const c = contextFromPage(withVars);
    expect(readAttr(withVars, "background-color", c)).toBe("#8C9A80");
  });

  it("lets widget input override page variables", () => {
    const withVars: EasyEmailProNode = {
      ...page,
      data: {
        variables: [{ name: "primary-color", value: "#8C9A80", type: "color" }],
      },
    };
    const c = withWidgetInput(contextFromPage(withVars), {
      "primary-color": "#d3943c",
    });
    const node: EasyEmailProNode = {
      type: "standard-button",
      attributes: { "background-color": "$var(primary-color)" },
    };
    expect(readAttr(node, "background-color", c)).toBe("#d3943c");
  });

  it("resolves __proto__ from page variables and widget JSON input", () => {
    const page: EasyEmailProNode = {
      type: "page",
      data: { variables: [{ name: "__proto__", value: "page" }] },
    };
    const node: EasyEmailProNode = {
      type: "standard-paragraph",
      attributes: { color: "$var(__proto__)" },
    };
    const base = contextFromPage(page);
    expect(readAttr(node, "color", base)).toBe("page");
    const widget = withWidgetInput(base, JSON.parse('{"__proto__":"widget"}'));
    expect(readAttr(node, "color", widget)).toBe("widget");
    expect(readAttr(node, "color", base)).toBe("page");
  });

  it("skips null variables and indexes later valid entries", () => {
    const page = {
      type: "page",
      data: { variables: [null, 42, { name: "brand", value: "red" }] },
      attributes: { color: "$var(brand)" },
    } as unknown as EasyEmailProNode;
    expect(readAttr(page, "color", contextFromPage(page))).toBe("red");
  });

  it("counts resolved and unresolved $var on the context stats", () => {
    const withVars: EasyEmailProNode = {
      type: "page",
      data: {
        variables: [{ name: "primary-color", value: "#8C9A80", type: "color" }],
      },
      attributes: {
        "background-color": "$var(primary-color)",
        color: "$var(nope)",
      },
    };
    const c = contextFromPage(withVars);
    expect(readAttr(withVars, "background-color", c)).toBe("#8C9A80");
    expect(readAttr(withVars, "color", c)).toBe("$var(nope)");
    expect(c.stats.resolved).toBe(1);
    expect(c.stats.unresolved).toBe(1);
  });

  it("does not double-count a repeated readAttr", () => {
    const withVars: EasyEmailProNode = {
      type: "page",
      data: {
        variables: [{ name: "primary-color", value: "#8C9A80", type: "color" }],
      },
      attributes: { "background-color": "$var(primary-color)" },
    };
    const c = contextFromPage(withVars);
    expect(readAttr(withVars, "background-color", c)).toBe("#8C9A80");
    expect(readAttr(withVars, "background-color", c)).toBe("#8C9A80");
    expect(c.stats.resolved).toBe(1);
    expect(c.stats.unresolved).toBe(0);
  });
});

describe("unwrapDocument", () => {
  it("returns a bare page as the page", () => {
    const { page, subject } = unwrapDocument({
      type: "page",
      children: [],
    });
    expect(page.type).toBe("page");
    expect(subject).toBe(undefined);
  });

  it("unwraps { subject, content }", () => {
    const { page, subject } = unwrapDocument({
      subject: "Hi",
      content: { type: "page", children: [] },
      html: "<html></html>",
    });
    expect(page.type).toBe("page");
    expect(subject).toBe("Hi");
  });
});

// Touch buildVariableTable so the brief's import stays live under lint.
describe("buildVariableTable", () => {
  it("indexes variables by name", () => {
    expect(
      buildVariableTable([
        { name: "primary-color", value: "#8C9A80", type: "color" },
      ]),
    ).toEqual({ "primary-color": "#8C9A80" });
  });
});
