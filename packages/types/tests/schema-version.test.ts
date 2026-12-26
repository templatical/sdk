import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CURRENT_SCHEMA_VERSION,
  TemplateSchemaVersionError,
  applyOperations,
  invertOperations,
  createDefaultTemplateContent,
  migrateTemplate,
} from "../src";
import {
  toCurrentTemplate,
  migrateBlocks,
  readSchemaVersion,
} from "../src/internal";
import { MIGRATION_STEPS } from "../src/migrations";

const FIXTURES = join(import.meta.dirname, "fixtures/migrations");
const STEPS = join(import.meta.dirname, "../src/migrations");

interface MigrationFixture {
  name: string;
  step: number;
  before: { blocks: unknown[]; settings?: Record<string, unknown> };
  after: { blocks: unknown[]; settings?: Record<string, unknown> };
}

const fixtureFiles = readdirSync(FIXTURES)
  .filter((file) => file.endsWith(".json"))
  .sort();

function load(file: string): MigrationFixture {
  return JSON.parse(
    readFileSync(join(FIXTURES, file), "utf8"),
  ) as MigrationFixture;
}

function errorOf(run: () => unknown): TemplateSchemaVersionError {
  try {
    run();
  } catch (error) {
    if (error instanceof TemplateSchemaVersionError) return error;
    throw error;
  }
  throw new Error("expected a TemplateSchemaVersionError");
}

describe("migration steps", () => {
  it("are numbered from 0 with no gaps, and set the current version", () => {
    expect(MIGRATION_STEPS.map((step) => [step.from, step.to])).toEqual(
      MIGRATION_STEPS.map((_, i) => [i, i + 1]),
    );
    expect(CURRENT_SCHEMA_VERSION).toBe(1);
  });

  it("have one file each, named after the version they produce", () => {
    const stepFiles = readdirSync(STEPS)
      .filter((file) => /^\d{3}-.+\.ts$/.test(file))
      .sort();
    expect(stepFiles.map((file) => Number(file.slice(0, 3)))).toEqual(
      MIGRATION_STEPS.map((step) => step.to),
    );
  });

  it("import nothing from the rest of the package, so a shared helper can't change them", () => {
    for (const file of readdirSync(STEPS).filter((f) => /^\d{3}-/.test(f))) {
      const source = readFileSync(join(STEPS, file), "utf8");
      const specifiers = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map(
        (match) => match[1],
      );
      expect(specifiers, file).toEqual(
        specifiers.filter((specifier) => specifier === "./step"),
      );
    }
  });

  it("have a manifest that matches every fixture byte for byte", () => {
    const fresh =
      fixtureFiles
        .map((file) => {
          const hash = createHash("sha256")
            .update(readFileSync(join(FIXTURES, file)))
            .digest("hex");
          return `${hash}  ${file}`;
        })
        .join("\n") + "\n";
    expect(readFileSync(join(FIXTURES, "MANIFEST.sha256"), "utf8")).toBe(fresh);
  });

  it("have at least one fixture per step, named with its number", () => {
    for (const step of MIGRATION_STEPS) {
      const prefix = String(step.to).padStart(3, "0");
      const cases = fixtureFiles.filter((file) => file.startsWith(prefix));
      expect(cases.length, prefix).toBeGreaterThan(0);
      for (const file of cases) expect(load(file).step, file).toBe(step.to);
    }
  });

  it.each(fixtureFiles)("%s", (file) => {
    const fixture = load(file);
    const document = structuredClone(fixture.before);
    MIGRATION_STEPS[fixture.step - 1].migrate(document);
    expect(document).toEqual(fixture.after);
  });
});

describe("migrateTemplate", () => {
  const settings = createDefaultTemplateContent().settings;
  const paragraph = { id: "p1", type: "paragraph", content: "<p>Hi</p>" };

  it("keeps an own __proto__ key as data when it renames a countdown's backgroundColor", () => {
    const countdown = JSON.parse(
      '{"id":"cd1","type":"countdown","__proto__":{"digitColor":"#ff0000"},"backgroundColor":"#ffffff"}',
    ) as Record<string, unknown>;

    const block = migrateTemplate({ blocks: [countdown], settings }).content
      .blocks[0] as unknown as Record<string, unknown>;

    expect(Object.getPrototypeOf(block)).toBe(Object.prototype);
    expect(Object.hasOwn(block, "__proto__")).toBe(true);
    expect(Object.keys(block)).toEqual([
      "id",
      "type",
      "__proto__",
      "digitBackgroundColor",
    ]);
    expect(block.digitColor).toBeUndefined();
    expect(block.digitBackgroundColor).toBe("#ffffff");
  });

  it("renames a countdown's backgroundColor in place, keeping the key's position", () => {
    const countdown = {
      id: "cd1",
      type: "countdown",
      labelFontSize: 12,
      backgroundColor: "#ffffff",
      fontFamily: "Arial",
      l10n: { de: { set: { digitColor: "#111111", backgroundColor: "#000000" } } },
    };

    const block = migrateTemplate({ blocks: [countdown], settings }).content
      .blocks[0] as unknown as Record<string, unknown> & {
      l10n: { de: { set: Record<string, unknown> } };
    };

    expect(Object.keys(block)).toEqual([
      "id",
      "type",
      "labelFontSize",
      "digitBackgroundColor",
      "fontFamily",
      "l10n",
    ]);
    expect(block.digitBackgroundColor).toBe("#ffffff");
    expect(Object.keys(block.l10n.de.set)).toEqual([
      "digitColor",
      "digitBackgroundColor",
    ]);
  });

  it("reads a template without schemaVersion as 0 and stamps the current version on a copy", () => {
    const input = { blocks: [paragraph], settings };
    const before = JSON.stringify(input);

    const result = migrateTemplate(input);

    expect(result.from).toBe(0);
    expect(result.migrated).toBe(true);
    expect(result.content).toEqual({
      schemaVersion: 1,
      blocks: [paragraph],
      settings,
    });
    expect(Object.keys(result.content)[0]).toBe("schemaVersion");
    expect(result.content).not.toBe(input);
    expect(result.content.blocks[0]).not.toBe(paragraph);
    expect(JSON.stringify(input)).toBe(before);
  });

  it("returns current content itself, without copying", () => {
    const input = { schemaVersion: 1, blocks: [paragraph], settings };

    const result = migrateTemplate(input);

    expect(result).toEqual({ content: input, from: 1, migrated: false });
    expect(result.content).toBe(input);
  });

  it("runs every step's fixture through the full chain", () => {
    for (const file of fixtureFiles) {
      const fixture = load(file);
      if (!fixture.before.settings) continue;
      expect(migrateTemplate(fixture.before).content, file).toEqual({
        schemaVersion: CURRENT_SCHEMA_VERSION,
        ...fixture.after,
      });
    }
  });

  it("refuses a schemaVersion newer than this SDK reads", () => {
    const error = errorOf(() =>
      migrateTemplate({ schemaVersion: 2, blocks: [], settings }),
    );
    expect(error.code).toBe("schema_version_unsupported");
    expect(error.schemaVersion).toBe(2);
    expect(error.name).toBe("TemplateSchemaVersionError");
    expect(error.message).toBe(
      "[Templatical] This template has schemaVersion 2, but this SDK reads up to 1. Upgrade @templatical packages to open it.",
    );
  });

  it.each([["1"], [1.5], [-1], [null], [Number.NaN]])(
    "refuses schemaVersion %j",
    (value) => {
      const error = errorOf(() =>
        migrateTemplate({ schemaVersion: value, blocks: [], settings }),
      );
      expect(error.code).toBe("invalid_schema_version");
      expect(error.schemaVersion).toEqual(value);
    },
  );

  it.each([[null], ["{}"], [[]], [{ settings }], [{ blocks: "x" }]])(
    "refuses %j, which has no blocks array",
    (value) => {
      expect(errorOf(() => migrateTemplate(value)).code).toBe(
        "invalid_template",
      );
    },
  );

  it("accepts a template without settings", () => {
    expect(migrateTemplate({ blocks: [] }).content).toEqual({
      schemaVersion: 1,
      blocks: [],
    });
  });

  it("is what createDefaultTemplateContent already is", () => {
    const content = createDefaultTemplateContent();
    expect(content.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrateTemplate(content).migrated).toBe(false);
  });
});

describe("migrateBlocks", () => {
  const blocks = [{ id: "p1", type: "paragraph", content: "<p>Hi</p>" }];

  it("returns current blocks themselves", () => {
    expect(migrateBlocks(blocks, 1)).toBe(blocks);
  });

  it("migrates a copy of blocks stored without a version", () => {
    const result = migrateBlocks(blocks, undefined);
    expect(result).toEqual(blocks);
    expect(result).not.toBe(blocks);
    expect(result[0]).not.toBe(blocks[0]);
  });

  it("refuses a newer version and a non-array", () => {
    expect(errorOf(() => migrateBlocks(blocks, 5)).code).toBe(
      "schema_version_unsupported",
    );
    expect(errorOf(() => migrateBlocks({}, 0)).code).toBe("invalid_template");
  });
});

describe("readSchemaVersion", () => {
  it("reads absent as 0 and returns a supported value as is", () => {
    expect(readSchemaVersion(undefined)).toBe(0);
    expect(readSchemaVersion(0)).toBe(0);
    expect(readSchemaVersion(1)).toBe(1);
  });
});

describe("toCurrentTemplate", () => {
  it("migrates a value with a blocks array", () => {
    expect(toCurrentTemplate({ blocks: [] })).toEqual({
      schemaVersion: 1,
      blocks: [],
    });
  });

  it("passes a value without blocks through, but still refuses its schemaVersion", () => {
    const partial = { settings: {} };
    expect(toCurrentTemplate(partial)).toBe(partial);
    expect(toCurrentTemplate("x")).toBe("x");
    expect(errorOf(() => toCurrentTemplate({ schemaVersion: 2 })).code).toBe(
      "schema_version_unsupported",
    );
    expect(errorOf(() => toCurrentTemplate({ schemaVersion: -1 })).code).toBe(
      "invalid_schema_version",
    );
  });
});

describe("inverting setContent", () => {
  const settings = { width: 600 };
  it("names no schemaVersion when the forward snapshot named none", () => {
    const state = { schemaVersion: 1, blocks: [], settings } as never;
    const [inverse] = invertOperations(state, [
      { op: "setContent", content: { blocks: [], settings } },
    ]);
    expect(inverse).toEqual({
      op: "setContent",
      content: { blocks: [], settings },
    });
    expect(() =>
      applyOperations(state, [
        { op: "setContent", content: { blocks: [], settings } },
        inverse,
      ]),
    ).not.toThrow();
  });

  it("restores the current version for a document stored without one", () => {
    const state = { blocks: [], settings } as never;
    const forward = [
      {
        op: "setContent" as const,
        content: { schemaVersion: 1, blocks: [], settings },
      },
    ];
    const after = applyOperations(state, forward);
    const restored = applyOperations(after, invertOperations(state, forward));
    expect(restored).toEqual({ schemaVersion: 1, blocks: [], settings });
  });

  it("restores the version the forward snapshot ran on", () => {
    const state = { schemaVersion: 0, blocks: [], settings } as never;
    const forward = [
      {
        op: "setContent" as const,
        content: { schemaVersion: 1, blocks: [], settings },
      },
    ];
    const after = applyOperations(state, forward);
    const restored = applyOperations(after, invertOperations(state, forward));
    expect(restored).toEqual({ schemaVersion: 1, blocks: [], settings });
  });
});

describe("readSchemaVersion messages", () => {
  it.each([
    [1n, "1"],
    ["1", '"1"'],
    [null, "null"],
    [{}, "an object"],
  ])("names %s without throwing", (value, shown) => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    for (const input of [value, cyclic]) {
      const error = errorOf(() => readSchemaVersion(input));
      expect(error.code).toBe("invalid_schema_version");
    }
    expect(errorOf(() => readSchemaVersion(value)).message).toBe(
      `[Templatical] Invalid schemaVersion ${shown}: expected a non-negative integer.`,
    );
  });
});
