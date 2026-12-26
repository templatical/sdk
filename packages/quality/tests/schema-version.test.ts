import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createImageBlock,
} from "@templatical/types";
import {
  lintAccessibility,
  lintCompatibility,
  lintDeliverability,
  lintLinks,
  lintLocalization,
  lintStructure,
  lintTemplate,
} from "../src";

function current() {
  return {
    ...createDefaultTemplateContent(),
    blocks: [
      createImageBlock({ id: "i1", src: "https://example.com/a.png", alt: "" }),
    ],
  };
}

describe("linting and schemaVersion", () => {
  it("lints content stored without a schemaVersion like current content", () => {
    const { schemaVersion: _, ...stored } = current();
    expect(lintTemplate(stored as ReturnType<typeof current>)).toEqual(
      lintTemplate(current()),
    );
  });

  it.each([
    ["lintTemplate", lintTemplate],
    ["lintAccessibility", lintAccessibility],
    ["lintStructure", lintStructure],
    ["lintLinks", lintLinks],
    ["lintDeliverability", lintDeliverability],
    ["lintCompatibility", lintCompatibility],
    ["lintLocalization", lintLocalization],
  ] as const)("%s refuses content a newer SDK wrote", (_name, lint) => {
    expect(() => lint({ ...current(), schemaVersion: 3 })).toThrow(
      expect.objectContaining({ code: "schema_version_unsupported" }),
    );
  });
});
