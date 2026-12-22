// Generates schema.json (JSON Schema for TemplateContent) directly from the
// canonical types in @templatical/types. This is the single source of truth for
// every consumer that validates a Templatical template — this package's own
// `validate`/`schema` CLI commands, and the templatical Agent Skill.
//
// This script writes SIX files: this package's own schema.json,
// skills/templatical/reference/schema.json,
// packages/ai-kit/schema/template-content.schema.json, the per-type field lists inside
// skills/templatical/reference/block-guide.md, and custom-block-schema.json
// (this package's copy plus skills/templatical/reference/custom-block-schema.json). The skill
// needs its schema copy committed in the repo because the agent reads it in
// context to generate templates — the CLI's `schema` command exists for other
// callers and does not replace the file. A package script reaching into
// skills/ looks odd until you consider the alternative: two separate
// generators producing what is supposed to be one artifact, which is exactly
// how the validator and the agent end up disagreeing about what a valid
// template is. One generator writing every output makes that impossible.
//
// The guide's field lists live between `<!-- BEGIN/END GENERATED FIELDS: x -->`
// markers; everything outside them is hand-written guidance and is preserved
// verbatim. `custom` carries no markers, because the skill never emits it, and
// `applyGuideRegions` skips any type whose BEGIN marker is absent.
//
// Re-run `pnpm --filter @templatical/template-tools run generate-schema` whenever
// the block model changes. No committed copy should ever be hand-edited.
//
// `buildSchema()` is exported so the test suite can regenerate in-memory and
// assert all committed copies are fresh and identical
// (tests/schema-freshness.test.ts, tests/schema-parity.test.ts) — that guard
// makes a stale or diverged schema impossible to merge.
import {
  DEFAULT_CONFIG,
  SchemaGenerator,
  createFormatter,
  createParser,
  tsApi,
} from "ts-json-schema-generator";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../..");

export const SCHEMA_PATH = resolve(here, "../schema.json");
export const SKILL_SCHEMA_PATH = resolve(
  repoRoot,
  "skills/templatical/reference/schema.json",
);
// @templatical/ai-kit ships the schema as a file for AI backends in any language
// and builds its editing prompt from it (A1). A third copy of the one
// artifact, written here so it can never be generated apart.
export const AI_SCHEMA_PATH = resolve(
  repoRoot,
  "packages/ai-kit/schema/template-content.schema.json",
);

// The block guide's per-type field lists are generated into marker pairs in
// this file, from the same schema object written above. Its prose outside
// those markers is hand-written and never touched.
export const SKILL_GUIDE_PATH = resolve(
  repoRoot,
  "skills/templatical/reference/block-guide.md",
);

export const CUSTOM_BLOCK_SCHEMA_PATH = resolve(
  here,
  "../custom-block-schema.json",
);
export const SKILL_CUSTOM_BLOCK_SCHEMA_PATH = resolve(
  repoRoot,
  "skills/templatical/reference/custom-block-schema.json",
);

// Documented once under "## Common block fields"; repeating them per block is
// what made a naive generated list larger than the hand-written text.
const COMMON_FIELDS = new Set([
  "id",
  "type",
  "styles",
  "visibility",
  "displayCondition",
  "mobile",
]);

/** A property's type, rendered the way the guide writes types. */
export function renderType(spec) {
  if (!spec || typeof spec !== "object") return "?";
  if (spec.$ref) return spec.$ref.split("/").pop();
  // Before `enum`, and reached again through `anyOf`: a literal member of a
  // union carries `const`, so handling it later renders `width` as
  // `int | string` instead of `int | "full"`.
  if (spec.const !== undefined) return JSON.stringify(spec.const);
  if (Array.isArray(spec.enum)) {
    return spec.enum.map((value) => JSON.stringify(value)).join(" | ");
  }
  if (Array.isArray(spec.anyOf)) {
    return spec.anyOf.map(renderType).join(" | ");
  }
  if (spec.type === "array") return `${renderType(spec.items)}[]`;
  // `number` renders as `int` because every numeric field in the block model
  // is a pixel dimension, and the guide's preamble states that convention.
  return (
    {
      string: "string",
      number: "int",
      integer: "int",
      boolean: "bool",
      object: "object",
    }[spec.type] ?? String(spec.type ?? "?")
  );
}

/** Block type -> the generated field-list body for its markers. */
export function buildGuideRegions(schema) {
  const regions = new Map();
  for (const definition of Object.values(schema.definitions ?? {})) {
    const blockType = definition.properties?.type?.const;
    if (!blockType) continue;
    const props = definition.properties ?? {};
    const required = new Set(definition.required ?? []);
    const render = (names) =>
      names.map((name) => `\`${name}\` (${renderType(props[name])})`).join(", ");
    const names = Object.keys(props).filter((n) => !COMMON_FIELDS.has(n));
    const req = render(names.filter((n) => required.has(n)));
    const opt = render(names.filter((n) => !required.has(n)));
    const lines = [];
    if (req) lines.push(`**Required** — ${req}.`);
    if (opt) lines.push(`**Optional** — ${opt}.`);
    regions.set(blockType, lines.join("\n"));
  }
  return regions;
}

/** Pure: `src` with each marker pair's body replaced. Throws on a mismatch. */
export function applyGuideRegions(src, regions) {
  let out = src;
  for (const [blockType, body] of regions) {
    const begin = `<!-- BEGIN GENERATED FIELDS: ${blockType} -->`;
    const end = `<!-- END GENERATED FIELDS: ${blockType} -->`;
    if (!out.includes(begin)) continue; // never-emitted types carry no markers
    const pattern = new RegExp(
      `${begin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${end.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
    );
    out = out.replace(pattern, `${begin}\n${body}\n${end}`);
  }
  // Two ways a region goes silently unguarded, neither of which a
  // regenerate-and-compare can see, because in both the region is simply never
  // rewritten and so already equals itself.
  const declared = [...out.matchAll(/<!-- BEGIN GENERATED FIELDS: ([a-z]+) -->/g)]
    .map(([, t]) => t);

  // A BEGIN whose END is gone: the region's regex has no closing anchor, so
  // `replace` above no-ops while the BEGIN marker still advertises the block as
  // generated. Checked before orphans because this one leaves stale content
  // sitting under a marker that claims it is fresh.
  const unclosed = declared.filter(
    (t) => !out.includes(`<!-- END GENERATED FIELDS: ${t} -->`),
  );
  if (unclosed.length > 0) {
    throw new Error(
      `block-guide.md opens a generated-field region it never closes: ` +
        `${unclosed.join(", ")}. Add the matching ` +
        `<!-- END GENERATED FIELDS: <type> --> marker — without it the region ` +
        `is never rewritten, so the freshness guard passes on stale content.`,
    );
  }

  // A pair for a block type the schema no longer declares: nothing in `regions`
  // ever targets it, so it sits there untouched.
  const orphans = declared.filter((t) => !regions.has(t));
  if (orphans.length > 0) {
    throw new Error(
      `block-guide.md has generated-field markers for types the schema does ` +
        `not declare: ${orphans.join(", ")}. Remove the section or fix the type.`,
    );
  }
  return out;
}

// No `tsconfig`: the repo compiles with TS 6, whose tsconfig carries options
// (e.g. `ignoreDeprecations: "6.0"`) that the generator's bundled TypeScript
// rejects. TemplateContent's type graph is self-contained under
// packages/types/src, so an isolated program built from the entry file is
// sufficient. `skipTypeCheck` avoids failing on lib types absent in isolation.
// `sortProps` keeps output deterministic so the freshness test is stable.
//
// Spreading DEFAULT_CONFIG is load-bearing and its absence is SILENT:
// building the generator by hand (below) skips the merge `createGenerator`
// does for us, and an unset `jsDoc` drops every `description` from the
// output — a schema that still validates the same templates, so only the
// freshness diff catches it.
const config = {
  ...DEFAULT_CONFIG,
  path: resolve(repoRoot, "packages/types/src/template.ts"),
  type: "TemplateContent",
  schemaId: "https://templatical.com/schema/template-content.json",
  additionalProperties: false,
  topRef: true,
  sortProps: true,
  skipTypeCheck: true,
};

// TemplateContent is JSON-serializable data — objects, arrays, unions, string
// and number literals — so `lib.es5.d.ts` covers every global it can reference.
// Anything needing a later lib (Map, Promise, Date) could not survive a JSON
// round-trip and does not belong in the block model.
//
// This is why the program is built here instead of via `createGenerator`, whose
// own program loads TypeScript's full default lib: 63 `lib.*.d.ts` files of DOM
// and ESNext declarations, none of which this schema reads. Measured 66 source
// files -> 6, and the cost is I/O, so it is worst exactly where it matters — on
// a cold CI runner, where the test that regenerates this schema was landing at
// 4902ms against vitest's 5000ms default.
const COMPILER_OPTIONS = {
  target: tsApi.ScriptTarget.ES2022,
  module: tsApi.ModuleKind.ESNext,
  moduleResolution: tsApi.ModuleResolutionKind.Bundler,
  lib: ["lib.es5.d.ts"],
  types: [],
  skipLibCheck: true,
  strict: true,
  noEmit: true,
};

// The generator accepts only programs built by its own TypeScript (7.x, through
// `tsApi`), never the repo's `typescript`. Each build opens a native compiler
// session and closes it, so importing this module starts no process.
function withSchemaProgram(path, build) {
  const api = new tsApi.API();
  try {
    return build(api.createProgram([path], COMPILER_OPTIONS));
  } finally {
    api.close();
  }
}

/** Build the JSON Schema for TemplateContent from the canonical types. */
export function buildSchema() {
  return withSchemaProgram(config.path, (program) =>
    new SchemaGenerator(
      program,
      createParser(program, config),
      createFormatter(config),
      config,
    ).createSchema(config.type),
  );
}

// A custom block definition is consumer code, not template data, and its
// `dataSource.onFetch` is a function. `functions: "hide"` drops it from the
// schema: the agent's working file never carries it (the TS handoff writes it),
// and the preview-only `dataSourcePreview` recipe is validated separately in
// src/custom-block/definition.ts.
const customBlockConfig = {
  ...config,
  path: resolve(repoRoot, "packages/types/src/custom-blocks.ts"),
  type: "CustomBlockDefinition",
  schemaId: "https://templatical.com/schema/custom-block-definition.json",
  functions: "hide",
};

const FIELD_REF = "#/definitions/CustomBlockField";
const REPEATABLE_REF = "#/definitions/CustomBlockRepeatableField";

/**
 * Restore the TS rule that a repeatable's sub-fields can't be repeatables.
 * The generator emits `Exclude<CustomBlockField, CustomBlockRepeatableField>[]`
 * as the whole union, so without this the schema the agent authors against
 * allows nesting that the handoff's `CustomBlockDefinition` type rejects.
 * Throws when the output stops having the shape it patches, so the patch
 * can't silently stop applying.
 */
export function forbidNestedRepeatables(schema) {
  const defs = schema.definitions;
  const union = defs.CustomBlockField?.anyOf;
  const items = defs.CustomBlockRepeatableField?.properties?.fields?.items;
  if (
    !Array.isArray(union) ||
    !union.some((r) => r.$ref === REPEATABLE_REF) ||
    items?.$ref !== FIELD_REF
  ) {
    throw new Error(
      "generate-schema: CustomBlockField's shape changed; revisit forbidNestedRepeatables.",
    );
  }
  defs.CustomBlockRepeatableItemField = {
    anyOf: union.filter((r) => r.$ref !== REPEATABLE_REF),
  };
  defs.CustomBlockRepeatableField.properties.fields.items = {
    $ref: "#/definitions/CustomBlockRepeatableItemField",
  };
  return schema;
}

/** Build the JSON Schema for CustomBlockDefinition (minus dataSource). */
export function buildCustomBlockSchema() {
  return withSchemaProgram(customBlockConfig.path, (program) =>
    forbidNestedRepeatables(
      new SchemaGenerator(
        program,
        createParser(program, customBlockConfig),
        createFormatter(customBlockConfig),
        customBlockConfig,
      ).createSchema(customBlockConfig.type),
    ),
  );
}

/** Serialize a schema object the same way the committed file is written. */
export function serializeSchema(schema) {
  return `${JSON.stringify(schema, null, 2)}\n`;
}

function main() {
  const schema = buildSchema();
  const serialized = serializeSchema(schema);
  for (const path of [SCHEMA_PATH, SKILL_SCHEMA_PATH, AI_SCHEMA_PATH]) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, serialized, "utf8");
  }
  const regions = buildGuideRegions(schema);
  const guide = applyGuideRegions(
    readFileSync(SKILL_GUIDE_PATH, "utf8"),
    regions,
  );
  writeFileSync(SKILL_GUIDE_PATH, guide, "utf8");
  const defCount = Object.keys(schema.definitions ?? {}).length;
  const guideCount = [
    ...guide.matchAll(/<!-- BEGIN GENERATED FIELDS: [a-z]+ -->/g),
  ].length;
  console.log(`Wrote ${SCHEMA_PATH} (${defCount} definitions)`);
  console.log(`Wrote ${SKILL_SCHEMA_PATH} (${defCount} definitions)`);
  console.log(`Wrote ${AI_SCHEMA_PATH} (${defCount} definitions)`);
  console.log(`Wrote ${SKILL_GUIDE_PATH} (${guideCount} generated field lists)`);

  const blockSerialized = serializeSchema(buildCustomBlockSchema());
  for (const path of [CUSTOM_BLOCK_SCHEMA_PATH, SKILL_CUSTOM_BLOCK_SCHEMA_PATH]) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, blockSerialized, "utf8");
  }
  console.log(`Wrote ${CUSTOM_BLOCK_SCHEMA_PATH}`);
  console.log(`Wrote ${SKILL_CUSTOM_BLOCK_SCHEMA_PATH}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main();
}
