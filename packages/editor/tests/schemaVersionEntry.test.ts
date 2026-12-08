// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import {
  createDefaultTemplateContent,
  TemplateSchemaVersionError,
  type Template,
  type TemplateContent,
  type TemplatesProvider,
} from "@templatical/types";
import {
  normalizeContentForConfig,
  normalizeRemoteOperations,
  withNormalizedTemplateLoads,
} from "../src/utils/normalizeMergeTagMarkup";

/** Content as a store kept it before 1.0: no schemaVersion. */
function storedV0(): Omit<TemplateContent, "schemaVersion"> {
  const { schemaVersion: _, ...rest } = createDefaultTemplateContent();
  return {
    ...rest,
    blocks: [{ id: "p1", type: "paragraph", content: "<p>Hi</p>" }],
  } as Omit<TemplateContent, "schemaVersion">;
}

describe("the editor's content entry point and schemaVersion", () => {
  it("brings stored v0 content to the current version, without touching the input", () => {
    const input = storedV0();
    const before = JSON.stringify(input);

    const result = normalizeContentForConfig(
      input as TemplateContent,
      undefined,
    );

    expect(result.schemaVersion).toBe(1);
    expect(result.blocks).toEqual(input.blocks);
    expect(JSON.stringify(input)).toBe(before);
  });

  it("still hands over a copy of current content", () => {
    const input = createDefaultTemplateContent();

    const result = normalizeContentForConfig(input, undefined);

    expect(result).toEqual(input);
    expect(result).not.toBe(input);
  });

  it("refuses content a newer SDK wrote", () => {
    expect(() =>
      normalizeContentForConfig(
        { ...createDefaultTemplateContent(), schemaVersion: 2 },
        undefined,
      ),
    ).toThrow(TemplateSchemaVersionError);
  });

  it("passes a value without blocks through, as before", () => {
    expect(
      normalizeContentForConfig(
        undefined as unknown as TemplateContent,
        undefined,
      ),
    ).toBeUndefined();
  });
});

describe("withNormalizedTemplateLoads and schemaVersion", () => {
  // Core's load() migrates, so it can tell collaboration that the stored
  // shape is old; the wrapper only normalizes merge tags.
  it("hands stored content on at its stored version", async () => {
    const stored = storedV0();
    const provider = {
      load: vi.fn(async (id: string) => ({ id, content: stored }) as Template),
      create: false,
      save: vi.fn(),
    } as unknown as TemplatesProvider;

    const template = await withNormalizedTemplateLoads(
      provider,
      undefined,
    ).load("tpl-1");

    expect(template.content).toEqual(stored);
    expect(template.content).not.toBe(stored);
    expect(template.content).not.toHaveProperty("schemaVersion");
  });
});

describe("normalizeRemoteOperations and a setContent's schemaVersion", () => {
  const current = createDefaultTemplateContent();

  it("migrates a snapshot that names an older version", () => {
    const [op] = normalizeRemoteOperations(
      [{ op: "setContent", content: { ...storedV0(), schemaVersion: 0 } }],
      current,
      undefined,
    );

    expect(op).toMatchObject({
      op: "setContent",
      content: { schemaVersion: 1 },
    });
  });

  it("leaves a snapshot without a version as the document's own shape", () => {
    const ops = [{ op: "setContent" as const, content: storedV0() }];

    const result = normalizeRemoteOperations(ops, current, undefined);

    expect(result).toBe(ops);
    expect(result[0]).not.toHaveProperty("content.schemaVersion");
  });

  it("leaves a malformed snapshot for the engine to refuse", () => {
    const ops = [{ op: "setContent", content: null }] as never;
    expect(normalizeRemoteOperations(ops, current, undefined)).toBe(ops);
  });
});
