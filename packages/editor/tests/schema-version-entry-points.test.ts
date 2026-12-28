import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every public way stored template content enters the SDK brings it to the
 * current `schemaVersion` first. A path that skips it reads old content as
 * if it were current, which is silent until a migration step changes what a
 * field means. Add a row here in the same change as a new entry point.
 * Behaviour is covered next to each package's code; this list is what keeps
 * a refactor from dropping a call.
 */
const ENTRY_POINTS: { file: string; calls: string[]; why: string }[] = [
  {
    file: "packages/editor/src/utils/normalizeMergeTagMarkup.ts",
    calls: ["migrateTemplate(content)", "migrateTemplate(op.content)"],
    why: "init({ content, layout }), setContent(), create({ content }), version history, and another session's setContent",
  },
  {
    file: "packages/core/src/editor.ts",
    calls: [
      "toCurrentTemplate(options.content)",
      "toCurrentTemplate(safeClone(input.content))",
      "toCurrentTemplate(stored.content)",
      "migratedTemplateIds.add(stored.id)",
    ],
    why: "headless useEditor({ content }), create({ content }) and load()",
  },
  {
    file: "packages/core/src/collaboration.ts",
    calls: [
      "migrateTemplate(template.content)",
      "editor?.takeMigratedTemplate?.(session.templateId)",
    ],
    why: "a session's start and a backend re-sync, which send a migrated document back",
  },
  {
    file: "packages/core/src/saved-blocks.ts",
    calls: ["migrateBlocks(entry.content, entry.schemaVersion)"],
    why: "saved blocks as the provider lists them",
  },
  {
    file: "packages/renderer/src/index.ts",
    calls: [
      "content = toCurrentTemplate(content)",
      "toCurrentTemplate(options.layout)",
    ],
    why: "renderToMjml(content, { layout })",
  },
  ...[
    "lint-template",
    "accessibility/index",
    "structure/index",
    "links/index",
    "deliverability/index",
    "compatibility/index",
    "localization/index",
  ].map((name) => ({
    file: `packages/quality/src/${name}.ts`,
    calls: ["content = toCurrentTemplate(content);"],
    why: "each public linter",
  })),
  {
    file: "packages/template-tools/src/cli/io.ts",
    calls: ["toCurrentTemplate(data)"],
    why: "the CLI's in-memory read",
  },
  ...["edit", "render", "strings"].map((command) => ({
    file: `packages/template-tools/src/cli/commands/${command}.ts`,
    calls: ["currentTemplate("],
    why: `templatical ${command}`,
  })),
  {
    file: "packages/template-tools/src/validate.ts",
    calls: ["readSchemaVersion(doc.schemaVersion)"],
    why: "validateTemplate refuses a newer or malformed schemaVersion",
  },
  {
    file: "packages/ai-kit/src/server/editing-session.ts",
    calls: ["toCurrentTemplate(options.content)"],
    why: "createEditingSession({ content })",
  },
];

const ROOT = join(import.meta.dirname, "../../..");

describe("schemaVersion entry points", () => {
  it.each(ENTRY_POINTS.map((entry) => [entry.file, entry] as const))(
    "%s migrates stored content",
    (_file, entry) => {
      const source = readFileSync(join(ROOT, entry.file), "utf8");
      for (const call of entry.calls) {
        expect(source.includes(call), `${call} (${entry.why})`).toBe(true);
      }
    },
  );
});
