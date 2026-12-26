import { describe, expect, it } from "vitest";
import { parseColor } from "../src/color";
import { expectLinear } from "./helpers/expectLinear";
import { COLOR_FIELDS } from "../src/color";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

describe("parseColor", () => {
  it("covers every colour property in the generated schema", () => {
    const schema = JSON.parse(
      readFileSync(
        join(
          dirname(fileURLToPath(import.meta.url)),
          "../../template-tools/schema.json",
        ),
        "utf8",
      ),
    ) as {
      definitions: Record<
        string,
        { properties?: Record<string, unknown>; required?: string[] }
      >;
    };
    const found = Object.entries(schema.definitions).flatMap(
      ([name, definition]) =>
        Object.keys(definition.properties ?? {})
          .filter((key) => /colou?r/i.test(key))
          .map((key) => `${name}.${key}`),
    );
    const covered = [
      ...new Set(
        Object.values(COLOR_FIELDS)
          .flat()
          .map(({ schema }) => schema),
      ),
    ];
    expect(found.sort()).toEqual(covered.sort());
    for (const field of Object.values(COLOR_FIELDS).flat()) {
      const [definition, property] = field.schema.split(".");
      expect(field.required, field.schema).toBe(
        schema.definitions[definition].required?.includes(property) ?? false,
      );
    }
  });
  it("canonicalizes opaque and partly transparent colours", () => {
    expect(parseColor("#AbC")).toEqual({ kind: "color", value: "#aabbcc" });
    expect(parseColor("#12345680")).toEqual({
      kind: "color",
      value: "rgba(18, 52, 86, 0.502)",
    });
    expect(parseColor("RGB(100% 0% 50%)")).toEqual({
      kind: "color",
      value: "#ff0080",
    });
    expect(parseColor("rgba(12, 34, 56, 50%)")).toEqual({
      kind: "color",
      value: "rgba(12, 34, 56, 0.5)",
    });
    expect(parseColor("rebeccapurple")).toEqual({
      kind: "color",
      value: "#663399",
    });
    expect(parseColor("rgb(300, 0, 0)")).toEqual({
      kind: "color",
      value: "#ff0000",
    });
    expect(parseColor("rgba(1, 2, 3, 1.5)")).toEqual({
      kind: "color",
      value: "#010203",
    });
    expect(parseColor("rgba(255, 0, 0, 0.0004)")).toEqual({
      kind: "transparent",
    });
    expect(parseColor("rgba(255, 0, 0, 0.9995)")).toEqual({
      kind: "color",
      value: "#ff0000",
    });
    expect(parseColor("rgb(-10, 0, 0)")).toEqual({
      kind: "color",
      value: "#000000",
    });
    expect(parseColor("rgb(300, -1, 0)")).toEqual({
      kind: "color",
      value: "#ff0000",
    });
    expect(parseColor("rgba(1, 2, 3, -0.2)")).toEqual({
      kind: "transparent",
    });
  });

  it("distinguishes transparent, unset, and invalid", () => {
    for (const input of ["transparent", "#12345600", "rgb(1 2 3 / 0)"])
      expect(parseColor(input)).toEqual({ kind: "transparent" });
    for (const input of [
      undefined,
      null,
      "",
      "  ",
      "inherit",
      "initial",
      "unset",
      "revert",
      "none",
    ])
      expect(parseColor(input)).toEqual({ kind: "unset" });
    for (const input of [
      "hsl(0 0% 0%)",
      "currentColor",
      "{{ brand.color }}",
      "constructor",
      "__proto__",
    ])
      expect(parseColor(input)).toEqual({ kind: "invalid", value: input });
  });

  it("rejects malformed channels, alpha and component counts", () => {
    for (const input of [
      42,
      "rgb(nope, 2, 3)",
      "rgba(1, 2, 3, nope)",
      "rgb(1, 2)",
      "rgb(1, 2, 3, 4, 5)",
      "rgb(1,,3)",
    ])
      expect(parseColor(input)).toEqual({ kind: "invalid", value: input });
    expect(parseColor("#123456")).toEqual({ kind: "color", value: "#123456" });
  });

  it("requires three channels before a slash", () => {
    expect(parseColor("rgb(255 0 / 0)")).toEqual({
      kind: "invalid",
      value: "rgb(255 0 / 0)",
    });
    expect(parseColor("rgb(255 0 0 / 0)")).toEqual({ kind: "transparent" });
  });

  it("requires uniform units in comma RGB syntax", () => {
    expect(parseColor("rgb(100%, 0, 0)")).toEqual({
      kind: "invalid",
      value: "rgb(100%, 0, 0)",
    });
    expect(parseColor("rgb(100% 0 0)")).toEqual({
      kind: "color",
      value: "#ff0000",
    });
  });

  it("scans adversarial input in linear time", () => {
    expect(parseColor(`rgb(${"1 ".repeat(2000)}!`)).toEqual({
      kind: "invalid",
      value: `rgb(${"1 ".repeat(2000)}!`,
    });
    expectLinear((n) => {
      const input = `rgb(${"1 ".repeat(n)}!`;
      return () => parseColor(input);
    }, 2000);
    expectLinear((n) => {
      const input = `rgb(1${" ".repeat(n)}x 2 3)`;
      return () => parseColor(input);
    }, 2000);
  });
});
