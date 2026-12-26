import { describe, expect, it, vi } from "vitest";
import type { MigrationStep } from "../src/migrations";

// No released step rewrites settings yet, so this suite adds one. A future
// step with `settings: true` must make the engine refuse an older batch's
// settings patch, which the shipped step list can't exercise.
vi.mock("../src/migrations", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/migrations")>();
  const settingsStep: MigrationStep = {
    from: original.MIGRATION_STEPS.length,
    to: original.MIGRATION_STEPS.length + 1,
    blockTypes: [],
    settings: true,
    migrate() {},
  };
  return {
    ...original,
    MIGRATION_STEPS: [...original.MIGRATION_STEPS, settingsStep],
  };
});

const { applyOperations } = await import("../src/operations");
const { CURRENT_SCHEMA_VERSION } = await import("../src/schema-version");

const olderBatch = { schemaVersion: CURRENT_SCHEMA_VERSION - 1 };

function content() {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    blocks: [{ id: "p1", type: "paragraph", content: "<p>Hi</p>" }],
    settings: { width: 600 },
  } as never;
}

describe("a later step that rewrites settings", () => {
  it("refuses an older batch's settings patch", () => {
    expect(() =>
      applyOperations(
        content(),
        [{ op: "updateSettings", set: { width: 640 } }],
        olderBatch,
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "schema_version_unsupported",
        opIndex: 0,
        message: "An older batch cannot patch settings.",
      }),
    );
  });

  it("refuses an older batch's settings language patch", () => {
    expect(() =>
      applyOperations(
        content(),
        [{ op: "updateSettingsLocale", locale: "de", set: {} } as never],
        olderBatch,
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "schema_version_unsupported",
        opIndex: 0,
      }),
    );
  });

  it("still applies an older batch's block patch the step doesn't touch", () => {
    const result = applyOperations(
      content(),
      [{ op: "updateBlock", blockId: "p1", set: { content: "<p>Bye</p>" } }],
      olderBatch,
    );
    expect(result.blocks[0]).toEqual({
      id: "p1",
      type: "paragraph",
      content: "<p>Bye</p>",
    });
  });

  it("applies a current batch's settings patch", () => {
    const result = applyOperations(
      content(),
      [{ op: "updateSettings", set: { width: 640 } }],
      { schemaVersion: CURRENT_SCHEMA_VERSION },
    );
    expect(result.settings.width).toBe(640);
  });
});
