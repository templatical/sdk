import { migrateTemplate } from "@templatical/types";

/**
 * Content stored at an older `schemaVersion` (missing is 0) is migrated in
 * memory before it is checked, as every SDK entry point reads it, so a field a
 * step renamed is not reported against the current schema. A newer or invalid
 * `schemaVersion`, a value without a `blocks` array, or one a migration step
 * can't read, is passed on as written: structural validation reports it as an
 * issue.
 */
export function readAtCurrentVersion(raw: unknown): {
  data: unknown;
  migratedFrom?: number;
} {
  try {
    const { content, from, migrated } = migrateTemplate(raw);
    return migrated ? { data: content, migratedFrom: from } : { data: raw };
  } catch {
    // A version error, or a malformed value a step can't read (a table id it
    // can't turn into a string): either way the document is checked as
    // written, so structural validation names the bad field.
    return { data: raw };
  }
}
