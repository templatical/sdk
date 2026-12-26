import {
  migrateTemplate,
  TemplateSchemaVersionError,
} from "@templatical/types";

/**
 * Content stored at an older `schemaVersion` (missing is 0) is migrated in
 * memory before it is checked, as every SDK entry point reads it, so a field a
 * step renamed is not reported against the current schema. A newer or invalid
 * `schemaVersion`, or a value without a `blocks` array, is passed on as
 * written: structural validation reports it as an issue.
 */
export function readAtCurrentVersion(raw: unknown): {
  data: unknown;
  migratedFrom?: number;
} {
  try {
    const { content, from, migrated } = migrateTemplate(raw);
    return migrated ? { data: content, migratedFrom: from } : { data: raw };
  } catch (error) {
    if (!(error instanceof TemplateSchemaVersionError)) throw error;
    return { data: raw };
  }
}
