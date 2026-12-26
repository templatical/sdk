import { describe, expect, it, vi } from "vitest";
import type { MigrationStep } from "../src/migrations";

// Step 1 changes tables whole, so every path to a child a wrapper doesn't
// hold is refused while it is crossed. This suite replaces the step list with
// one that only renames a field, which the shipped list can't exercise.
vi.mock("../src/migrations", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/migrations")>();
  const fieldStep: MigrationStep = {
    from: 0,
    to: 1,
    blockTypes: ["countdown"],
    blockFields: { countdown: ["oldName"] },
    settings: false,
    migrate() {},
  };
  return { ...original, MIGRATION_STEPS: [fieldStep] };
});

const { applyOperations } = await import("../src/operations");

function content() {
  return {
    schemaVersion: 1,
    blocks: [
      {
        id: "w1",
        type: "wrapper",
        children: [{ id: "p1", type: "paragraph", content: "<p>Hi</p>" }],
        styles: {},
      },
    ],
    settings: { width: 600, locale: "en", locales: ["de"] },
  } as never;
}

function setOnMissingChild(field: string) {
  return () =>
    applyOperations(
      content(),
      [
        {
          op: "updateBlockLocale",
          blockId: "w1",
          locale: "de",
          set: { [`children.cd9.${field}`]: "#000000" },
        } as never,
      ],
      { schemaVersion: 0 },
    );
}

describe("a step that only renames a field", () => {
  it("refuses a path to a child the wrapper doesn't hold when it names the field", () => {
    expect(setOnMissingChild("oldName")).toThrowError(
      expect.objectContaining({
        code: "schema_version_unsupported",
        opIndex: 0,
        blockId: "w1",
      }),
    );
  });

  it("leaves a path to a missing child's other field to the path rule", () => {
    expect(setOnMissingChild("otherName")).toThrowError(
      expect.objectContaining({
        code: "invalid_operation",
        opIndex: 0,
        message:
          'Override path "children.cd9.otherName" is immutable or doesn\'t resolve.',
      }),
    );
  });
});

describe("a wrapper without a children list", () => {
  it("treats a child path as reaching no child", () => {
    const malformed = {
      schemaVersion: 1,
      blocks: [{ id: "w1", type: "wrapper", children: "none", styles: {} }],
      settings: { width: 600, locale: "en", locales: ["de"] },
    } as never;
    expect(() =>
      applyOperations(
        malformed,
        [
          {
            op: "updateBlockLocale",
            blockId: "w1",
            locale: "de",
            set: { "children.cd9.oldName": "#000000" },
          } as never,
        ],
        { schemaVersion: 0 },
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "schema_version_unsupported",
        blockId: "w1",
      }),
    );
  });
});
