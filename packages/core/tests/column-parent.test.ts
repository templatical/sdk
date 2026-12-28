import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Core and types are installed together and both reach `@templatical/editor`,
// so one name must mean one type: core narrows the types `BlockParent` under
// its own name instead of declaring a second `BlockParent`.
const report = readFileSync(
  fileURLToPath(new URL("../etc/core.api.md", import.meta.url)),
  "utf8",
);

describe("core's parent types", () => {
  it("exports ColumnParent as the section-column member of BlockParent", () => {
    expect(report).toContain(
      "export type ColumnParent = Extract<BlockParent, {\n    sectionId: string;\n}>;",
    );
  });

  it("declares no BlockParent of its own", () => {
    expect(report).not.toMatch(/export (interface|type) BlockParent\b/);
  });

  it("exports BlockPlacement for the useBlockActions positions", () => {
    expect(report).toMatch(
      /export interface BlockPlacement \{\n    \/\/ \(undocumented\)\n    index\?: number;\n    \/\/ \(undocumented\)\n    parent\?: ColumnParent;\n\}/,
    );
  });
});
