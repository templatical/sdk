import { describe, expect, it } from "vitest";
import { SdkError } from "@templatical/types";
import { convertUnlayerTemplate } from "../converter";

const INVALID_MESSAGE =
  "Invalid Unlayer template: a row, column, content or item list entry in body is null or not an object. Ensure you are passing a valid Unlayer JSON design (the output of editor.saveDesign).";

function expectInvalidSource(run: () => void): void {
  expect(run).toThrow(INVALID_MESSAGE);
  expect(run).not.toThrow(TypeError);
  let caught: unknown;
  try {
    run();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(SdkError);
  expect(caught).toMatchObject({
    code: "invalid_source",
    message: INVALID_MESSAGE,
  });
}

function rejects(rows: unknown[], extra: Record<string, unknown> = {}): void {
  expectInvalidSource(() =>
    convertUnlayerTemplate({ body: { values: {}, rows, ...extra } } as never),
  );
}

const row = (contents: unknown[]) => ({
  values: {},
  columns: [{ values: {}, contents }],
});

describe("malformed structural nodes", () => {
  it("refuses a null body row", () => rejects([null]));
  it("refuses a primitive header row", () => rejects([], { headers: ["bad"] }));
  it("refuses an array footer row", () => rejects([], { footers: [[]] }));
  it("refuses a null column", () => rejects([{ values: {}, columns: [null] }]));
  it("refuses a null content", () => rejects([row([null])]));
  it("refuses a null menu item", () =>
    rejects([row([{ type: "menu", values: { menu: { items: [null] } } }])]));
  it("refuses a null social icon", () =>
    rejects([row([{ type: "social", values: { icons: { icons: [null] } } }])]));
  it("refuses a null translated menu item", () =>
    rejects([
      row([
        {
          type: "menu",
          values: {
            menu: { items: [{ text: "Home" }] },
            _languages: { de: { menu: { items: [null] } } },
          },
        },
      ]),
    ]));
});

describe("absent optional lists", () => {
  it("accepts a row without columns and a column without contents", () => {
    const result = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [{ values: {} }, { values: {}, columns: [{ values: {} }] }],
      },
    } as never);
    expect(
      result.content.blocks.map((block) => [
        block.type,
        block.type === "section" ? block.children : null,
      ]),
    ).toEqual([["section", [[]]]]);
  });
  it("skips a non-object translation", () => {
    const result = convertUnlayerTemplate({
      body: {
        values: {},
        rows: [
          row([
            {
              type: "menu",
              values: {
                menu: {
                  items: [{ text: "Home", link: { values: { href: "/" } } }],
                },
                _languages: { de: "Startseite" },
              },
            },
          ]),
        ],
      },
    } as never);
    expect(result.content.blocks).toHaveLength(1);
    const [section] = result.content.blocks;
    expect(section.type).toBe("section");
    const children = section.type === "section" ? section.children : [];
    expect(
      children.map((column) =>
        column.map((block) =>
          block.type === "menu" ? block.items.map((item) => item.text) : [],
        ),
      ),
    ).toEqual([[["Home"]]]);
    expect(JSON.stringify(result.content)).not.toContain("Startseite");
  });
});

describe("malformed list containers", () => {
  it("refuses object-valued body.rows", () => {
    expectInvalidSource(() =>
      convertUnlayerTemplate({ body: { values: {}, rows: {} } } as never),
    );
  });
  it("refuses object-valued headers", () => rejects([], { headers: {} }));
  it("refuses object-valued columns", () =>
    rejects([{ values: {}, columns: {} }]));
  it("refuses object-valued contents", () =>
    rejects([{ values: {}, columns: [{ values: {}, contents: {} }] }]));
  it("refuses object-valued menu items", () =>
    rejects([row([{ type: "menu", values: { menu: { items: {} } } }])]));
  it("refuses object-valued social icons", () =>
    rejects([row([{ type: "social", values: { icons: { icons: {} } } }])]));
});
