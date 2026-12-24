// Structural validation of a Templatical template against the generated JSON
// Schema, plus the @templatical/quality lint layered on top.
//
// Structural validation is discriminator-aware: each block is checked against
// the subschema for its declared `type` (e.g. a block with `"type": "button"`
// is validated as a ButtonBlock), so errors are precise ("blocks[2] (button)
// must have required property 'url'") instead of the raw anyOf's "must match
// exactly one schema in anyOf".

import Ajv, { type ValidateFunction, type ErrorObject } from "ajv";
import {
  lintTemplate,
  type LintIssue,
  type LintOptions,
} from "@templatical/quality";
import {
  defaultLocaleOf,
  elementIdIssues,
  isSafePath,
  isStructuralLocalePath,
  isLocaleTag,
  readPath,
  withImpliedLocaleDefaults,
  resolveLocale,
  SETTINGS_TRANSLATABLE_FIELDS,
  translatableFields,
  SdkError,
  type Block,
  type BlockLocaleLayer,
  type CustomBlockDefinition,
  type SettingsLocaleLayer,
  type TemplateContent,
  CURRENT_SCHEMA_VERSION,
  TemplateSchemaVersionError,
} from "@templatical/types";
import { readSchemaVersion } from "@templatical/types/internal";
import rawSchema from "../schema.json";

interface SchemaDefinition {
  properties?: { type?: { const?: unknown } } & Record<string, unknown>;
  [key: string]: unknown;
}

interface SchemaDocument {
  definitions: Record<string, SchemaDefinition>;
  [key: string]: unknown;
}

/** The generated JSON Schema for `TemplateContent`, as a plain object. */
export const schema = rawSchema as unknown as SchemaDocument;

const ajv = new Ajv({ allErrors: true, strict: false });

// Map a block's `type` discriminator (e.g. "button", "social") to its schema
// definition name (e.g. "ButtonBlock", "SocialIconsBlock"), derived from the
// schema itself so it never drifts from the generated defs.
const typeToDef: Record<string, string> = {};
for (const [name, def] of Object.entries(schema.definitions)) {
  const constType = def?.properties?.type?.const;
  if (typeof constType === "string") {
    typeToDef[constType] = name;
  }
}

const validatorCache = new Map<string, ValidateFunction>();

function validatorFor(defName: string): ValidateFunction {
  const cached = validatorCache.get(defName);
  if (cached) return cached;

  const definitions = structuredClone(schema.definitions);
  // A section's `children` holds nested blocks (Block[][]). Keep the column
  // shape here; we validate the blocks separately for precise paths.
  if (defName === "SectionBlock") {
    const section = definitions.SectionBlock;
    if (section?.properties) {
      section.properties.children = { type: "array", items: { type: "array" } };
    }
  }
  const compiled = ajv.compile({
    $ref: `#/definitions/${defName}`,
    definitions,
  });
  validatorCache.set(defName, compiled);
  return compiled;
}

const settingsValidator = ajv.compile({
  $ref: "#/definitions/TemplateSettings",
  definitions: structuredClone(schema.definitions),
});

interface FlatBlock {
  /** Dotted path used in the human sentence (`blocks[0].children[0]`). */
  path: string;
  /** JSON Pointer for the same block (`/blocks/0/children/0`). */
  pointer: string;
  block: Record<string, unknown> | null;
}

export interface ValidationIssue {
  ruleId: string;
  severity: "error" | "warning" | "info";
  message: string;
  /** JSON Pointer into the template. `""` is the root. */
  path?: string;
  blockId?: string;
}

function escapePointer(segment: string): string {
  return segment.replaceAll("~", "~0").replaceAll("/", "~1");
}

/** `blocks[0].children[0][0].items[0].id` → `/blocks/0/children/0/0/items/0/id`. */
function dottedPathToPointer(dotted: string): string {
  return `/${dotted
    .replaceAll(/\[(\d+)\]/g, ".$1")
    .split(".")
    .map(escapePointer)
    .join("/")}`;
}

function issue(
  ruleId: string,
  message: string,
  path: string,
  blockId?: string,
): ValidationIssue {
  return {
    ruleId,
    severity: "error",
    message,
    path,
    ...(blockId !== undefined ? { blockId } : {}),
  };
}

function blockIdOf(block: Record<string, unknown> | null): string | undefined {
  return typeof block?.id === "string" ? block.id : undefined;
}

/**
 * Maps each block pointer of a projection to its block id. `resolveLocale`
 * drops hidden blocks, so a projected pointer is not a pointer into the input
 * template; the block id is the same in both. Built once per projection, so
 * looking up many issues stays linear.
 */
function blockIdsByPointer(content: TemplateContent): Map<string, string> {
  const flat: FlatBlock[] = [];
  flattenBlocks(content.blocks, "blocks", "/blocks", flat);
  const ids = new Map<string, string>();
  for (const entry of flat) {
    const id = blockIdOf(entry.block);
    if (id !== undefined) ids.set(entry.pointer, id);
  }
  return ids;
}

/**
 * Id of the deepest block whose pointer is the given pointer or one of its
 * ancestors. A pointer that names no block (settings, the root) returns
 * undefined.
 */
function blockIdAtPointer(
  ids: Map<string, string>,
  pointer: string,
): string | undefined {
  for (
    let end = pointer.length;
    end > 0;
    end = pointer.lastIndexOf("/", end - 1)
  ) {
    const id = ids.get(pointer.slice(0, end));
    if (id !== undefined) return id;
  }
  return undefined;
}

function flattenBlocks(
  blocks: unknown,
  basePath: string,
  basePointer: string,
  out: FlatBlock[],
): void {
  if (!Array.isArray(blocks)) return;
  blocks.forEach((block, i) => {
    const path = `${basePath}[${i}]`;
    const pointer = `${basePointer}/${i}`;
    out.push({ path, pointer, block: block ?? null });
    if (block?.type === "section" && Array.isArray(block.children)) {
      block.children.forEach((column: unknown, ci: number) => {
        flattenBlocks(
          column,
          `${path}.children[${ci}]`,
          `${pointer}/children/${ci}`,
          out,
        );
      });
    } else if (block?.type === "wrapper") {
      flattenBlocks(
        block.children,
        `${path}.children`,
        `${pointer}/children`,
        out,
      );
    }
  });
}

function formatAjvErrors(
  errors: ErrorObject[] | null | undefined,
  prefix: string,
  pointerBase: string,
  blockId?: string,
): ValidationIssue[] {
  return (errors ?? []).map((e) => {
    const where = `${prefix}${e.instancePath}`;
    const extra =
      e.keyword === "additionalProperties"
        ? ` (${(e.params as { additionalProperty?: string }).additionalProperty})`
        : "";
    const property =
      e.keyword === "required"
        ? (e.params as { missingProperty?: string }).missingProperty
        : e.keyword === "additionalProperties"
          ? (e.params as { additionalProperty?: string }).additionalProperty
          : undefined;
    const path =
      `${pointerBase}${e.instancePath}` +
      (typeof property === "string" ? `/${escapePointer(property)}` : "");
    return issue(
      `schema.${e.keyword}`,
      `${where} ${e.message}${extra}`,
      path,
      blockId,
    );
  });
}

function pathNeedsDottedElementId(target: unknown, path: string): boolean {
  const segments = path.split(".");
  let current = target;
  for (let i = 0; i < segments.length; i++) {
    if (Array.isArray(current)) {
      const remaining = segments.slice(i).join(".");
      if (
        current.some(
          (item) =>
            typeof item?.id === "string" &&
            item.id.includes(".") &&
            (remaining === item.id || remaining.startsWith(`${item.id}.`)),
        )
      )
        return true;
    }
    current = readPath(current, segments[i]);
  }
  return false;
}

/** True for a layout's slot block and for any block that contains it. */
function holdsSlot(block: unknown): boolean {
  if (block === null || typeof block !== "object") return false;
  const { type, children } = block as { type?: unknown; children?: unknown };
  if (type === "slot") return true;
  return (
    Array.isArray(children) &&
    children.some((child) =>
      Array.isArray(child) ? child.some(holdsSlot) : holdsSlot(child),
    )
  );
}

function validateLocalization(
  content: TemplateContent,
  flat: FlatBlock[],
  definitions: readonly CustomBlockDefinition[],
): ValidationIssue[] {
  const { settings } = content;
  if (
    settings.locales === undefined &&
    settings.l10n === undefined &&
    !flat.some(({ block }) => block?.l10n !== undefined)
  )
    return [];

  const issues: ValidationIssue[] = [];
  const checkedTag = (
    tag: string,
    where: string,
    path: string,
  ): string | undefined => {
    if (isLocaleTag(tag)) return tag.toLowerCase();
    issues.push(
      issue(
        "localization.locale-tag",
        `${where} must be a valid locale tag (2–3 letter language, then 2–8 character subtags)`,
        path,
      ),
    );
    return undefined;
  };
  const fallback = checkedTag(
    defaultLocaleOf(content),
    "settings.locale",
    "/settings/locale",
  );
  const locales = settings.locales ?? [];
  if (settings.locales?.length === 0) {
    issues.push(
      issue(
        "localization.empty-locales",
        "settings.locales must be omitted when empty",
        "/settings/locales",
      ),
    );
  }
  const seen = new Set<string>();
  locales.forEach((tag, i) => {
    const path = `/settings/locales/${i}`;
    const normalized = checkedTag(tag, `settings.locales[${i}]`, path);
    if (normalized === undefined) return;
    if (normalized === fallback) {
      issues.push(
        issue(
          "localization.default-in-locales",
          `settings.locales[${i}] must not contain the default locale`,
          path,
        ),
      );
    }
    if (seen.has(normalized)) {
      issues.push(
        issue(
          "localization.duplicate-locale",
          `settings.locales[${i}] is a duplicate locale`,
          path,
        ),
      );
    }
    seen.add(normalized);
  });

  const checkLayers = (
    target: unknown,
    layers: Record<string, BlockLocaleLayer | SettingsLocaleLayer> | undefined,
    where: string,
    wherePointer: string,
    textPaths: readonly string[],
    immutable: readonly string[],
    blockId?: string,
  ) => {
    if (layers === undefined) return;
    if (Object.keys(layers).length === 0) {
      issues.push(
        issue(
          "localization.empty-layer",
          `${where}.l10n must be omitted when empty`,
          `${wherePointer}/l10n`,
          blockId,
        ),
      );
    }
    for (const [locale, layer] of Object.entries(layers)) {
      const prefix = `${where}.l10n[${JSON.stringify(locale)}]`;
      const localePointer = `${wherePointer}/l10n/${escapePointer(locale)}`;
      checkedTag(locale, prefix, localePointer);
      if (!locales.includes(locale)) {
        issues.push(
          issue(
            "localization.undeclared-locale",
            `${prefix} must be declared in settings.locales`,
            localePointer,
            blockId,
          ),
        );
      }
      if (Object.keys(layer).length === 0) {
        issues.push(
          issue(
            "localization.empty-layer",
            `${prefix} must be omitted when empty`,
            localePointer,
            blockId,
          ),
        );
      }
      for (const kind of ["text", "set"] as const) {
        const entries = layer[kind];
        if (entries === undefined) continue;
        const kindPointer = `${localePointer}/${kind}`;
        if (Object.keys(entries).length === 0) {
          issues.push(
            issue(
              "localization.empty-layer",
              `${prefix}.${kind} must be omitted when empty`,
              kindPointer,
              blockId,
            ),
          );
        }
        for (const path of Object.keys(entries)) {
          const field = `${prefix}.${kind}[${JSON.stringify(path)}]`;
          const fieldPointer = `${kindPointer}/${escapePointer(path)}`;
          if (!isSafePath(path)) {
            issues.push(
              issue(
                "localization.unsafe-path",
                `${field} is an unsafe path`,
                fieldPointer,
                blockId,
              ),
            );
            continue;
          }
          if (readPath(target, path) === undefined) {
            if (pathNeedsDottedElementId(target, path)) {
              issues.push(
                issue(
                  "localization.dotted-element-id",
                  `${field}: element ids containing '.' can't be localized`,
                  fieldPointer,
                  blockId,
                ),
              );
              continue;
            }
            const segments = path.split(".");
            const parent =
              segments.length === 1
                ? target
                : readPath(
                    withImpliedLocaleDefaults(target),
                    segments.slice(0, -1).join("."),
                  );
            if (
              kind === "text" ||
              parent === null ||
              typeof parent !== "object" ||
              Array.isArray(parent)
            ) {
              issues.push(
                issue(
                  "localization.unresolved-path",
                  `${field} does not resolve in its base`,
                  fieldPointer,
                  blockId,
                ),
              );
            }
          }
          if (immutable.includes(path.split(".")[0])) {
            issues.push(
              issue(
                "localization.immutable",
                `${field} cannot override ${path.split(".")[0]}`,
                fieldPointer,
                blockId,
              ),
            );
          }
          if (
            kind === "set" &&
            isStructuralLocalePath(target as Block, path, entries[path])
          ) {
            issues.push(
              issue(
                "localization.structure",
                `${field} cannot override structure`,
                fieldPointer,
                blockId,
              ),
            );
          }
          if (kind === "text" && !textPaths.includes(path)) {
            issues.push(
              issue(
                "localization.not-translatable",
                `${field} is not translatable`,
                fieldPointer,
                blockId,
              ),
            );
          }
          if (kind === "text" && layer.set && Object.hasOwn(layer.set, path)) {
            issues.push(
              issue(
                "localization.text-and-set",
                `${field} must not appear in both text and set`,
                fieldPointer,
                blockId,
              ),
            );
          }
        }
      }
    }
  };

  for (const { path, pointer, block } of flat) {
    const typed = block as unknown as Block;
    const blockId = blockIdOf(block);
    checkLayers(
      typed,
      typed.l10n,
      path,
      pointer,
      translatableFields(typed, definitions),
      ["id", "type", "children", "l10n", "mobile"],
      blockId,
    );
    if (!holdsSlot(typed)) continue;
    for (const [locale, layer] of Object.entries(typed.l10n ?? {})) {
      if (layer?.hidden === true)
        issues.push(
          issue(
            "localization.slot-hidden",
            `${path}.l10n[${JSON.stringify(locale)}].hidden cannot hide the layout's slot or a block that contains it`,
            `${pointer}/l10n/${escapePointer(locale)}/hidden`,
            blockId,
          ),
        );
    }
  }
  checkLayers(
    settings,
    settings.l10n,
    "settings",
    "/settings",
    SETTINGS_TRANSLATABLE_FIELDS,
    ["locale", "locales", "l10n"],
  );
  return issues;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export interface ValidateTemplateOptions {
  /** Custom block definitions whose translated `text` paths are accepted. */
  definitions?: readonly CustomBlockDefinition[];
}

/**
 * Structural validation. Synchronous, depends only on ajv + the committed
 * schema.json, followed by localization semantics. Custom text paths require
 * the matching definitions; without them, custom blocks have no text paths.
 */
export function validateTemplate(
  data: unknown,
  options: ValidateTemplateOptions = {},
): ValidationResult {
  const definitions = options.definitions ?? [];
  const issues: ValidationIssue[] = [];

  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return {
      valid: false,
      issues: [issue("schema.type", "(root) must be an object", "")],
    };
  }

  const doc = data as Record<string, unknown>;

  if (doc.schemaVersion !== undefined) {
    try {
      readSchemaVersion(doc.schemaVersion);
    } catch (error) {
      if (!(error instanceof TemplateSchemaVersionError)) throw error;
      issues.push(
        issue(
          error.code === "schema_version_unsupported"
            ? "schema.schemaVersion"
            : "schema.type",
          error.code === "schema_version_unsupported"
            ? `schemaVersion ${String(doc.schemaVersion)} is newer than this tool reads (up to ${CURRENT_SCHEMA_VERSION}); upgrade @templatical/template-tools`
            : "schemaVersion must be a non-negative integer",
          "/schemaVersion",
        ),
      );
    }
  }
  if (!Array.isArray(doc.blocks)) {
    issues.push(issue("schema.type", "blocks must be an array", "/blocks"));
  }
  if (doc.settings === null || typeof doc.settings !== "object") {
    issues.push(
      issue("schema.type", "settings must be an object", "/settings"),
    );
  } else if (!settingsValidator(doc.settings)) {
    issues.push(
      ...formatAjvErrors(settingsValidator.errors, "settings", "/settings"),
    );
  }

  const flat: FlatBlock[] = [];
  flattenBlocks(doc.blocks, "blocks", "/blocks", flat);
  for (const { path, pointer, block } of flat) {
    const type = block?.type;
    const blockId = blockIdOf(block);
    const defName =
      typeof type === "string" && Object.hasOwn(typeToDef, type)
        ? typeToDef[type]
        : undefined;
    if (!defName) {
      const known = Object.keys(typeToDef).join(", ");
      issues.push(
        issue(
          "schema.unknown-block-type",
          `${path} has unknown or missing block type ${JSON.stringify(type)} (expected one of: ${known})`,
          `${pointer}/type`,
          blockId,
        ),
      );
      continue;
    }
    const validate = validatorFor(defName);
    if (!validate(block)) {
      issues.push(
        ...formatAjvErrors(
          validate.errors,
          `${path} (${type})`,
          pointer,
          blockId,
        ),
      );
    }
  }

  if (issues.length === 0) {
    issues.push(
      ...validateLocalization(data as TemplateContent, flat, definitions),
    );
  }

  issues.push(
    ...elementIdIssues(doc as unknown as TemplateContent).map(({ path, id }) =>
      issue(
        "schema.element-id",
        `${path}: Element id "${id}" must not contain "." or "/".`,
        dottedPathToPointer(path),
      ),
    ),
  );

  if (issues.length === 0) {
    const content = data as TemplateContent;
    for (const locale of content.settings.locales ?? []) {
      const projected = resolveLocale(content, locale);
      const projection = validateTemplate(projected, {
        definitions,
      });
      // The projection's pointer can name a different block once an earlier
      // block is hidden in this language. Keep the projected block's id and
      // drop the pointer; the message names the language.
      const ids = blockIdsByPointer(projected);
      issues.push(
        ...projection.issues.map((found) => {
          // `issue()` always sets path, so the cast only drops the optional type.
          const blockId = blockIdAtPointer(ids, found.path as string);
          return {
            ruleId: found.ruleId,
            severity: found.severity,
            message: `Locale "${locale}": ${found.message}`,
            ...(blockId !== undefined ? { blockId } : {}),
          };
        }),
      );
    }
  }

  return {
    valid: issues.every((found) => found.severity !== "error"),
    issues,
  };
}

export interface QualityLintResult {
  issues: LintIssue[];
  /** Set when the linter itself threw — the template is structurally suspect. */
  error?: string;
}

/**
 * Quality layer — all lint categories. `LintOptions.rules` overrides full
 * rule ids; `messageLocale` selects messages and `contentLocale` selects
 * the language version of the template.
 *
 * Assumes structurally-valid input, so callers should run `validateTemplate`
 * first; the try/catch is a guard against a malformed template crashing the
 * linter rather than a substitute for that ordering.
 */
export function runQualityLint(
  data: unknown,
  options: LintOptions = {},
): QualityLintResult {
  try {
    return { issues: lintTemplate(data as TemplateContent, options) ?? [] };
  } catch (err) {
    if (err instanceof SdkError && err.code === "unknown_locale") throw err;
    return {
      issues: [],
      error:
        err instanceof Error
          ? err.message || "Quality lint failed."
          : String(err) || "Quality lint failed.",
    };
  }
}
