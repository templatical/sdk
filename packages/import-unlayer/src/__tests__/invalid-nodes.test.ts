import { describe, expect, it } from "vitest";
import { convertUnlayerTemplate } from "../converter";

const INVALID_MESSAGE =
  "Invalid Unlayer template: a row, column, content or item list entry in body is null or not an object. Ensure you are passing a valid Unlayer JSON design (the output of editor.saveDesign).";

function rejects(rows: unknown[], extra: Record<string, unknown> = {}): void {
  const run = () =>
    convertUnlayerTemplate({ body: { values: {}, rows, ...extra } } as never);
  expect(run).toThrow(INVALID_MESSAGE);
  expect(run).not.toThrow(TypeError);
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
