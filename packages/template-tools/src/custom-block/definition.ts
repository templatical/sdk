// Structural validation of a custom block definition: the generated
// CustomBlockDefinition schema (dataSource excluded, see generate-schema.mjs),
// the hand-written dataSourcePreview recipe schema, and the field-model checks
// a JSON Schema can't express (duplicate keys, bounds that are ordered,
// defaults within bounds). It takes a JSON working file or the object a
// consumer's own module exports, `dataSource` function included, so the same
// check can run in their CI over the definitions they ship.

import Ajv, { type ErrorObject } from "ajv";
import rawSchema from "../../custom-block-schema.json";
import { MAX_REPEATABLE_ITEMS } from "./specimen";
import type { CustomBlockCheckResult, CustomBlockIssue } from "./types";

const ajv = new Ajv({ allErrors: true, strict: false });
const validateDefinition = ajv.compile(rawSchema as object);

// Owned by this package: the recipe is a template-tools concept, not part of
// the SDK's block model, so it has no generated schema to drift from.
// Reports the first problem only: a recipe is small, and one pointed message
// reads better than a cascade of missing-property errors.
const validateRecipe = new Ajv({ allErrors: false, strict: false }).compile({
  type: "object",
  additionalProperties: false,
  required: ["label", "request", "map"],
  properties: {
    label: { type: "string", minLength: 1 },
    request: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        method: { enum: ["GET", "POST"] },
        url: { type: "string", minLength: 1 },
        headers: { type: "object", additionalProperties: { type: "string" } },
        body: { type: "string" },
      },
    },
    map: {
      type: "object",
      additionalProperties: { type: "string", minLength: 1 },
    },
  },
});

/** Ajv errors for a definition or a recipe. Null means the schema accepted the value. */
export function schemaIssues(
  errors: ErrorObject[] | null | undefined,
  base = "",
): CustomBlockIssue[] {
  return (errors ?? []).map((e) => {
    const property =
      e.keyword === "required"
        ? (e.params as { missingProperty?: string }).missingProperty
        : e.keyword === "additionalProperties"
          ? (e.params as { additionalProperty?: string }).additionalProperty
          : undefined;
    const path =
      `${base}${e.instancePath}` +
      (typeof property === "string"
        ? `/${property.replaceAll("~", "~0").replaceAll("/", "~1")}`
        : "");
    return {
      ruleId: `schema.${e.keyword}`,
      severity: "error" as const,
      path: path || "/",
      message: `${base}${e.instancePath || ""} ${e.message ?? "is invalid"}${
        e.keyword === "additionalProperties"
          ? ` (\`${(e.params as { additionalProperty: string }).additionalProperty}\`)`
          : ""
      }`.trim(),
    };
  });
}

interface FieldLike {
  key: string;
  type: string;
  default?: unknown;
  min?: number;
  max?: number;
  minItems?: number;
  maxItems?: number;
  options?: { value: string }[];
  fields?: FieldLike[];
}

const isCount = (n: number | undefined) =>
  n === undefined || (Number.isInteger(n) && n >= 0);

function fieldIssues(fields: FieldLike[], base: string): CustomBlockIssue[] {
  const issues: CustomBlockIssue[] = [];
  const seen = new Set<string>();
  fields.forEach((field, i) => {
    const path = `${base}/${i}`;
    if (seen.has(field.key)) {
      issues.push({
        ruleId: "field.duplicate-key",
        severity: "error",
        path,
        message: `Field key \`${field.key}\` is used twice; the second would overwrite the first's value.`,
      });
    }
    seen.add(field.key);
    if (
      field.type === "number" &&
      field.min !== undefined &&
      field.max !== undefined &&
      field.min > field.max
    ) {
      issues.push({
        ruleId: "field.range",
        severity: "error",
        path,
        message: `\`${field.key}\` has min ${field.min} above max ${field.max}, so no value is allowed.`,
      });
    }
    if (field.type === "number" && typeof field.default === "number") {
      const below = field.min !== undefined && field.default < field.min;
      const above = field.max !== undefined && field.default > field.max;
      if (below || above) {
        issues.push({
          ruleId: "field.default-range",
          severity: "error",
          path: `${path}/default`,
          message: `\`${field.key}\` defaults to ${field.default}, outside ${field.min ?? "-∞"}–${field.max ?? "∞"}.`,
        });
      }
    }
    if (
      field.type === "select" &&
      field.default !== undefined &&
      !(field.options ?? []).some((o) => o.value === field.default)
    ) {
      issues.push({
        ruleId: "field.default-option",
        severity: "error",
        path: `${path}/default`,
        message: `\`${field.key}\` defaults to "${String(field.default)}", which is not one of its options.`,
      });
    }
    if (field.type === "repeatable") {
      const { minItems, maxItems } = field;
      if (!isCount(minItems) || !isCount(maxItems)) {
        issues.push({
          ruleId: "field.items-range",
          severity: "error",
          path,
          message: `\`${field.key}\`'s minItems and maxItems must be whole numbers of 0 or more.`,
        });
      } else if (
        (minItems ?? 0) > MAX_REPEATABLE_ITEMS ||
        (maxItems ?? 0) > MAX_REPEATABLE_ITEMS
      ) {
        issues.push({
          ruleId: "field.items-limit",
          severity: "error",
          path,
          message: `\`${field.key}\`'s minItems and maxItems must be at most ${MAX_REPEATABLE_ITEMS}: a repeatable list holds up to ${MAX_REPEATABLE_ITEMS} items.`,
        });
      } else if (
        minItems !== undefined &&
        maxItems !== undefined &&
        minItems > maxItems
      ) {
        issues.push({
          ruleId: "field.items-range",
          severity: "error",
          path,
          message: `\`${field.key}\` has minItems ${minItems} above maxItems ${maxItems}, so no list length is allowed.`,
        });
      } else if (Array.isArray(field.default)) {
        const n = field.default.length;
        if (
          (minItems !== undefined && n < minItems) ||
          (maxItems !== undefined && n > maxItems)
        ) {
          issues.push({
            ruleId: "field.default-items",
            severity: "error",
            path: `${path}/default`,
            message: `\`${field.key}\` defaults to ${n} item(s), outside ${minItems ?? 0}–${maxItems ?? "∞"}; the palette would insert a list the editor won't allow.`,
          });
        }
      }
      if (field.fields) {
        issues.push(...fieldIssues(field.fields, `${path}/fields`));
      }
    }
  });
  return issues;
}

/**
 * A module's `dataSource` is `{ label, onFetch }` with a function, which the
 * schema can't describe (the generator hides functions). A JSON working file
 * can't hold a function at all, so there it is always an error that points at
 * `dataSourcePreview`.
 */
function dataSourceIssues(dataSource: unknown): CustomBlockIssue[] {
  const ds = dataSource as { label?: unknown; onFetch?: unknown } | null;
  const issue = (message: string): CustomBlockIssue[] => [
    { ruleId: "schema", severity: "error", path: "/dataSource", message },
  ];
  if (ds === null || typeof ds !== "object" || Array.isArray(ds)) {
    return issue("`dataSource` must be an object with `label` and `onFetch`.");
  }
  if (typeof ds.onFetch !== "function") {
    return issue(
      "`dataSource.onFetch` must be a function. A JSON working file can't hold one: preview with `dataSourcePreview`, and write `dataSource` in the module at handoff.",
    );
  }
  if (typeof ds.label !== "string" || ds.label === "") {
    return issue("`dataSource.label` must be a non-empty string.");
  }
  return [];
}

export function validateCustomBlockDefinition(
  data: unknown,
): CustomBlockCheckResult {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return {
      valid: false,
      issues: [
        {
          ruleId: "schema.type",
          severity: "error",
          path: "/",
          message: "A custom block definition must be a JSON object.",
        },
      ],
    };
  }
  const { dataSourcePreview, dataSource, ...definition } = data as Record<
    string,
    unknown
  >;
  const issues: CustomBlockIssue[] = [];
  if (dataSource !== undefined) issues.push(...dataSourceIssues(dataSource));
  if (!validateDefinition(definition)) {
    issues.push(...schemaIssues(validateDefinition.errors));
  }
  if (dataSourcePreview !== undefined && !validateRecipe(dataSourcePreview)) {
    issues.push(...schemaIssues(validateRecipe.errors, "/dataSourcePreview"));
  }
  if (issues.length === 0) {
    issues.push(
      ...fieldIssues((definition as { fields: FieldLike[] }).fields, "/fields"),
    );
  }
  return { valid: !issues.some((i) => i.severity === "error"), issues };
}
