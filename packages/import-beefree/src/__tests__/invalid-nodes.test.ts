import { describe, expect, it } from "vitest";
import { convertBeeFreeTemplate } from "../converter";

const INVALID_MESSAGE =
  "Invalid Beefree template: a row, column, module or item list entry in page.rows is null or not an object. Ensure you are passing a valid Beefree JSON export.";

function rejects(rows: unknown[]): void {
  const run = () => convertBeeFreeTemplate({ page: { rows } } as never);
  expect(run).toThrow(INVALID_MESSAGE);
  expect(run).not.toThrow(TypeError);
}

const module = (type: string, descriptor: unknown) => ({ type, descriptor });
const row = (modules: unknown[]) => ({ columns: [{ modules }] });

describe("malformed structural nodes", () => {
  it("refuses a null row", () => rejects([null]));
  it("refuses a primitive column", () => rejects([{ columns: [42] }]));
  it("refuses an array module", () => rejects([row([[]])]));
  it("refuses a null module descriptor", () =>
    rejects([row([module("mailup-bee-newsletter-modules-text", null)])]));
  it("refuses a null menu item", () =>
    rejects([
      row([
        module("mailup-bee-newsletter-modules-menu", {
          menuItemsList: { items: [null] },
        }),
      ]),
    ]));
  it("refuses a null social icon", () =>
    rejects([
      row([
        module("mailup-bee-newsletter-modules-social", {
          iconsList: { icons: [null] },
        }),
      ]),
    ]));
  it("refuses a null Icons module item", () =>
    rejects([
      row([
        module("mailup-bee-newsletter-modules-icons", {
          iconsList: { icons: [null] },
        }),
      ]),
    ]));
  it("refuses a null table header row", () =>
    rejects([
      row([
        module("mailup-bee-newsletter-modules-table", {
          table: { content: { headers: [null] } },
        }),
      ]),
    ]));
  it("refuses a null table body row", () =>
    rejects([
      row([
        module("mailup-bee-newsletter-modules-table", {
          table: { content: { rows: [null] } },
        }),
      ]),
    ]));
  it("refuses a null table cell", () =>
    rejects([
      row([
        module("mailup-bee-newsletter-modules-table", {
          table: { content: { rows: [{ cells: [null] }] } },
        }),
      ]),
    ]));
});

describe("empty modules", () => {
  it("skips an empty module that has no descriptor", () => {
    const { content, report } = convertBeeFreeTemplate({
      page: {
        rows: [row([{ type: "mailup-bee-newsletter-modules-empty" }])],
      },
    } as never);
    expect(content.blocks).toEqual([]);
    expect(report.entries).toContainEqual({
      beeFreeModuleType: "mailup-bee-newsletter-modules-empty",
      templaticalBlockType: null,
      status: "skipped",
      note: "The module is empty.",
    });
  });
});
