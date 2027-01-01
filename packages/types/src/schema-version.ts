import type { Block } from "./blocks";
import { safeClone } from "./clone";
import { SdkError } from "./config";
import { MIGRATION_STEPS, type MigrationDocument } from "./migrations";
import type { TemplateContent } from "./template";

/**
 * The stored-shape version this SDK writes and reads. A template's
 * `schemaVersion` below this is migrated on the way in; one above it is
 * refused.
 */
export const CURRENT_SCHEMA_VERSION: number = MIGRATION_STEPS.length;

/** The `code` of a {@link TemplateSchemaVersionError}. */
export type TemplateSchemaVersionErrorCode =
  "schema_version_unsupported" | "invalid_schema_version" | "invalid_template";

/**
 * Thrown by {@link migrateTemplate} and {@link migrateBlocks} for content this
 * SDK cannot read: a `schemaVersion` newer than {@link CURRENT_SCHEMA_VERSION}
 * (written by a newer SDK), a `schemaVersion` that is not a non-negative
 * integer, or a value with no `blocks` array.
 */
export class TemplateSchemaVersionError extends SdkError {
  declare readonly code: TemplateSchemaVersionErrorCode;

  constructor(
    message: string,
    code: TemplateSchemaVersionErrorCode,
    /** The `schemaVersion` found, when there was one. */
    readonly schemaVersion?: unknown,
  ) {
    super(message, { code });
    this.name = "TemplateSchemaVersionError";
  }
}

/** What {@link migrateTemplate} returns. */
export interface TemplateMigration {
  /**
   * The content at {@link CURRENT_SCHEMA_VERSION}. When `migrated` is false
   * this is the input object itself; otherwise a copy.
   */
  content: TemplateContent;
  /** The version the input was at: its `schemaVersion`, or 0 when absent. */
  from: number;
  /** Whether any step ran (`from` was below the current version). */
  migrated: boolean;
}

/** A value for an error message; `JSON.stringify` throws on a bigint or a cycle. */
function describe(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (value === null || typeof value !== "object") return String(value);
  return Array.isArray(value) ? "an array" : "an object";
}

/**
 * Read a stored `schemaVersion`. Absent (or `undefined`) is 0: every template
 * written before 1.0. Anything else must be a non-negative integer no newer
 * than this SDK.
 */
export function readSchemaVersion(value: unknown): number {
  if (value === undefined) return 0;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new TemplateSchemaVersionError(
      `[Templatical] Invalid schemaVersion ${describe(value)}: expected a non-negative integer.`,
      "invalid_schema_version",
      value,
    );
  }
  if (value > CURRENT_SCHEMA_VERSION) {
    throw new TemplateSchemaVersionError(
      `[Templatical] This template has schemaVersion ${value}, but this SDK reads up to ${CURRENT_SCHEMA_VERSION}. Upgrade @templatical packages to open it.`,
      "schema_version_unsupported",
      value,
    );
  }
  return value;
}

function runSteps(document: MigrationDocument, from: number): void {
  for (let version = from; version < CURRENT_SCHEMA_VERSION; version++) {
    MIGRATION_STEPS[version].migrate(document);
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Bring stored template JSON to {@link CURRENT_SCHEMA_VERSION}. Every SDK
 * entry point that accepts stored content runs it, so callers only need it
 * when they read or write stored JSON themselves (a backend that validates
 * against the schema, a batch upgrade of a template store).
 *
 * Content already at the current version is returned as is, without a copy.
 * Older content is copied, migrated step by step, and stamped with
 * `schemaVersion`. Throws {@link TemplateSchemaVersionError} for content a
 * newer SDK wrote, an invalid `schemaVersion`, or a value with no `blocks`
 * array.
 */
export function migrateTemplate(input: unknown): TemplateMigration {
  if (!isObject(input) || !Array.isArray(input.blocks)) {
    throw new TemplateSchemaVersionError(
      "[Templatical] Template content must be an object with a `blocks` array.",
      "invalid_template",
    );
  }
  const from = readSchemaVersion(input.schemaVersion);
  if (from === CURRENT_SCHEMA_VERSION) {
    return {
      content: input as unknown as TemplateContent,
      from,
      migrated: false,
    };
  }
  const { schemaVersion: _, ...rest } = safeClone(input);
  const document = rest as unknown as MigrationDocument;
  runSteps(document, from);
  return {
    content: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      ...(document as unknown as Omit<TemplateContent, "schemaVersion">),
    },
    from,
    migrated: true,
  };
}

/**
 * {@link migrateTemplate} for SDK entry points that also accept partial or
 * hand-rolled content: a value with a `blocks` array is migrated, anything
 * else comes back as is for the caller's own shape checks. Still throws
 * {@link TemplateSchemaVersionError} for a newer or invalid `schemaVersion`.
 */
export function toCurrentTemplate<T>(content: T): T {
  if (!isObject(content)) return content;
  if (!Array.isArray(content.blocks)) {
    readSchemaVersion(content.schemaVersion);
    return content;
  }
  return migrateTemplate(content).content as unknown as T;
}

/**
 * {@link migrateTemplate} for a bare block list stored at `schemaVersion`,
 * such as a saved block's `content`. Returns the input array itself when
 * `schemaVersion` is current, otherwise a migrated copy.
 *
 * Pass `0` or `undefined` for blocks stored before 1.0. Store
 * {@link CURRENT_SCHEMA_VERSION} next to the result: blocks stored without it
 * are migrated again on the next read, which escapes their table cells twice.
 * Throws {@link TemplateSchemaVersionError} for a value that isn't an array, an
 * invalid `schemaVersion`, or blocks a newer SDK wrote.
 */
export function migrateBlocks(
  blocks: unknown,
  schemaVersion: unknown,
): Block[] {
  if (!Array.isArray(blocks)) {
    throw new TemplateSchemaVersionError(
      "[Templatical] Blocks must be an array.",
      "invalid_template",
    );
  }
  const from = readSchemaVersion(schemaVersion);
  if (from === CURRENT_SCHEMA_VERSION) return blocks as Block[];
  const document: MigrationDocument = { blocks: safeClone(blocks) };
  runSteps(document, from);
  return document.blocks as Block[];
}
