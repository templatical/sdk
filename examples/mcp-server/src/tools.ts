// The MCP surface: five tools and one resource over the template store. An
// agent lists templates, reads one, changes it with a batch of operations and
// checks or renders the result. Every change goes through the same operation
// engine the editor runs, so the agent cannot write a shape the editor rejects.
import { McpServer } from "@modelcontextprotocol/server";
import { renderToMjml } from "@templatical/renderer";
import {
  applyOperations,
  OperationError,
  runQualityLint,
  schema,
  validateTemplate,
} from "@templatical/template-tools";
import {
  migrateTemplate,
  TemplateSchemaVersionError,
  type Operation,
  type Template,
  type TemplateContent,
} from "@templatical/types";
import * as z from "zod";
import { getTemplate, listTemplates, updateTemplate } from "./store.ts";

type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

const ok = (value: unknown): ToolResult => ({
  content: [{ type: "text", text: JSON.stringify(value) }],
});

const refuse = (value: Record<string, unknown>): ToolResult => ({
  content: [{ type: "text", text: JSON.stringify(value) }],
  isError: true,
});

const SCHEMA_URI = "templatical://schema/template-content";

// One write at a time per template in this process, so the baseUpdatedAt check
// and the save can't interleave with another tool call. Two processes, or this
// server beside an app that also saves, need the store to make the save
// conditional instead (for example `UPDATE … WHERE updated_at = $base`).
const queues = new Map<string, Promise<unknown>>();
function serialized<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).then(task, task);
  const settled = run.catch(() => undefined);
  queues.set(key, settled);
  void settled.then(() => {
    if (queues.get(key) === settled) queues.delete(key);
  });
  return run;
}

/**
 * A stored template with its content at the schema version this SDK reads. A
 * template stored by an older SDK is migrated in memory and saved at the
 * current version by the next apply_operations; one stored by a newer SDK is
 * refused with its error code (`schema_version_unsupported`).
 */
async function readTemplate(
  templateId: string,
): Promise<{ template: Template } | { refused: ToolResult }> {
  const template = await getTemplate(templateId);
  if (!template) return { refused: refuse({ code: "template_missing", templateId }) };
  try {
    return { template: { ...template, content: migrateTemplate(template.content).content } };
  } catch (error) {
    if (!(error instanceof TemplateSchemaVersionError)) throw error;
    return {
      refused: refuse({
        code: error.code,
        templateId,
        ...(error.schemaVersion !== undefined && { schemaVersion: error.schemaVersion }),
        message: error.message,
      }),
    };
  }
}

async function applyBatch(
  templateId: string,
  operations: Operation[],
  baseUpdatedAt: string | undefined,
): Promise<ToolResult> {
  const read = await readTemplate(templateId);
  if ("refused" in read) return read.refused;
  const { template } = read;
  if (baseUpdatedAt !== undefined && baseUpdatedAt !== template.updatedAt) {
    return refuse({ code: "stale", updatedAt: template.updatedAt });
  }

  let next: TemplateContent;
  try {
    next = applyOperations(template.content, operations);
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    return refuse({
      code: error.code,
      opIndex: error.opIndex,
      ...(error.blockId !== undefined && { blockId: error.blockId }),
      message: error.message,
    });
  }

  // A valid template must stay valid. One stored before a schema change may
  // already fail validation; a batch may then fix it step by step, but never
  // leave more errors than it found.
  const before = validateTemplate(template.content).issues.filter(
    (issue) => issue.severity === "error",
  ).length;
  const after = validateTemplate(next).issues.filter(
    (issue) => issue.severity === "error",
  );
  if (after.length > before) {
    return refuse({ code: "invalid_template", issues: after });
  }
  const saved = await updateTemplate(templateId, { content: next });
  if (!saved) return refuse({ code: "template_missing", templateId });
  return ok({ id: saved.id, updatedAt: saved.updatedAt });
}

const templateId = z
  .string()
  .describe("A template id from list_templates or the editor URL (?template=<id>).");

// The operation engine checks each operation's shape and answers
// `invalid_operation` for a bad one, so the tool schema only asks for objects
// with an `op` and leaves the vocabulary to the engine and its docs.
const operations = z
  .array(z.looseObject({ op: z.string() }))
  .min(1)
  .max(100)
  .describe(
    "1–100 operations, applied in order, all or nothing: addBlock, moveBlock, deleteBlock, updateBlock, updateSettings, setContent. Positions name a sibling id in `after` (null: first). Add `expect` to refuse a change when the block no longer holds the value you read. Vocabulary: https://docs.templatical.com/api/operations",
  );

const content = z
  .looseObject({ blocks: z.array(z.unknown()), settings: z.unknown() })
  .describe(`Template content. Its JSON Schema is the ${SCHEMA_URI} resource.`);

export function createTemplaticalMcpServer(): McpServer {
  const server = new McpServer({ name: "templatical-example", version: "1.0.0" });

  server.registerResource(
    "template-content-schema",
    SCHEMA_URI,
    {
      title: "Templatical template JSON Schema",
      description: "The JSON Schema every template's content validates against.",
      mimeType: "application/schema+json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/schema+json",
          text: JSON.stringify(schema),
        },
      ],
    }),
  );

  server.registerTool(
    "list_templates",
    {
      title: "List email templates",
      description: "Every template's id, name and last change, the most recently changed first.",
      annotations: { readOnlyHint: true },
    },
    async () => ok(await listTemplates()),
  );

  server.registerTool(
    "get_template",
    {
      title: "Read an email template",
      description:
        "A template's id, name, updatedAt and content. Pass updatedAt back to apply_operations as baseUpdatedAt.",
      inputSchema: z.object({ templateId }),
      annotations: { readOnlyHint: true },
    },
    async ({ templateId }) => {
      const read = await readTemplate(templateId);
      return "refused" in read ? read.refused : ok(read.template);
    },
  );

  server.registerTool(
    "apply_operations",
    {
      title: "Change an email template",
      description:
        "Apply a batch of operations to a template and save it. Nothing is saved when an operation is refused, when the batch leaves the template with more validation errors than it had, or when baseUpdatedAt no longer matches.",
      inputSchema: z.object({
        templateId,
        operations,
        baseUpdatedAt: z
          .string()
          .optional()
          .describe(
            "The updatedAt you read. When the template changed since, the batch is refused with `stale` and you read it again.",
          ),
      }),
      annotations: { destructiveHint: true, idempotentHint: false },
    },
    ({ templateId, operations, baseUpdatedAt }) =>
      serialized(templateId, () =>
        applyBatch(templateId, operations as unknown as Operation[], baseUpdatedAt),
      ),
  );

  server.registerTool(
    "validate_template",
    {
      title: "Check an email template",
      description:
        "Returns valid and issues. Structural issues come first, then quality lint. Each issue is { ruleId, severity, message, path?, blockId? }; lint issues add their own fields. valid is false when any issue has severity error, structural or lint.",
      inputSchema: z.object({ content }),
      annotations: { readOnlyHint: true },
    },
    async ({ content }) => {
      const structural = validateTemplate(content);
      // The linter assumes a structurally valid template.
      const lint = structural.valid ? runQualityLint(content) : { issues: [] };
      // A lint pass that threw checked nothing, so it can't report valid.
      if ("error" in lint && lint.error !== undefined) {
        return refuse({ code: "lint_failed", message: lint.error });
      }
      const issues = [...structural.issues, ...lint.issues];
      return ok({
        valid: issues.every((issue) => issue.severity !== "error"),
        issues,
      });
    },
  );

  server.registerTool(
    "render_template",
    {
      title: "Render an email template to MJML",
      description:
        "The template as MJML. Compile it to HTML with your own MJML library. Custom blocks render only when the template carries their rendered HTML.",
      inputSchema: z.object({ templateId }),
      annotations: { readOnlyHint: true },
    },
    async ({ templateId }) => {
      const read = await readTemplate(templateId);
      if ("refused" in read) return read.refused;
      return ok({ mjml: await renderToMjml(read.template.content) });
    },
  );

  return server;
}
