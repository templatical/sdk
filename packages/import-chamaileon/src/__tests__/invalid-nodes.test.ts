import { describe, expect, it } from "vitest";
import { SdkError } from "@templatical/types";
import { convertChamaileonTemplate } from "../converter";

const INVALID_MESSAGE =
  "Invalid Chamaileon template: expected the document JSON object from getDocument().";

function rejects(children: unknown[]): void {
  const run = () =>
    convertChamaileonTemplate({ body: { type: "body", children } } as never);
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

describe("malformed structural nodes", () => {
  it("refuses a null body child", () => rejects([null]));
  it("refuses a primitive fullwidth child", () =>
    rejects([{ type: "fullwidth", children: ["bad"] }]));
  it("refuses an array in a multicolumn", () =>
    rejects([
      {
        type: "fullwidth",
        children: [{ type: "multicolumn", children: [[]] }],
      },
    ]));
  it("refuses a null column child", () =>
    rejects([
      {
        type: "fullwidth",
        children: [
          {
            type: "multicolumn",
            children: [{ type: "column", children: [null] }],
          },
        ],
      },
    ]));
  it("refuses a null nested box child", () =>
    rejects([
      { type: "fullwidth", children: [{ type: "box", children: [null] }] },
    ]));
  it("refuses a null loop child", () =>
    rejects([{ type: "loop", children: [null] }]));
});
