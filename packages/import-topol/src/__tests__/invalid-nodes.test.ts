import { describe, expect, it } from "vitest";
import { SdkError } from "@templatical/types";
import { convertTopolTemplate } from "../converter";

const INVALID_MESSAGE =
  'Invalid Topol template: expected the design JSON object — Topol hands you this directly from its editor\'s onSave callback, or under "definition" (template API) or "json" (predefined-templates API) in its API response.';

function rejects(children: unknown[]): void {
  const run = () =>
    convertTopolTemplate({ tagName: "mj-global-style", children } as never);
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
  it("refuses a null root child", () => rejects([null]));
  it("refuses a primitive container child", () =>
    rejects([{ tagName: "mj-container", children: [42] }]));
  it("refuses an array section child", () =>
    rejects([
      {
        tagName: "mj-container",
        children: [{ tagName: "mj-section", children: [[]] }],
      },
    ]));
  it("refuses a null column child", () =>
    rejects([
      {
        tagName: "mj-container",
        children: [
          {
            tagName: "mj-section",
            children: [{ tagName: "mj-column", children: [null] }],
          },
        ],
      },
    ]));
});
