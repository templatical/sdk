import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  createTitleBlock,
  TemplateSchemaVersionError,
} from "@templatical/types";
import { renderToMjml } from "../src";

function current() {
  return {
    ...createDefaultTemplateContent(),
    blocks: [
      createTitleBlock({ id: "t1", content: "Order" }),
      createParagraphBlock({ id: "p1", content: "<p>a &amp; b</p>" }),
    ],
  };
}

describe("renderToMjml and schemaVersion", () => {
  it("renders content stored without a schemaVersion like current content", async () => {
    const { schemaVersion: _, ...stored } = current();

    expect(await renderToMjml(stored as ReturnType<typeof current>)).toBe(
      await renderToMjml(current()),
    );
  });

  it("refuses content a newer SDK wrote", async () => {
    await expect(
      renderToMjml({ ...current(), schemaVersion: 2 }),
    ).rejects.toBeInstanceOf(TemplateSchemaVersionError);
  });

  it("refuses a layout a newer SDK wrote", async () => {
    await expect(
      renderToMjml(current(), {
        layout: { ...createDefaultTemplateContent(), schemaVersion: 7 },
      }),
    ).rejects.toMatchObject({ code: "schema_version_unsupported" });
  });
});
