/**
 * What a migration step works on: a template's blocks, and its settings when
 * there are some (a saved block has none). Untyped on purpose: a step reads
 * stored JSON as it was written, not as today's types describe it.
 */
export interface MigrationDocument {
  blocks: unknown[];
  settings?: Record<string, unknown>;
}

/**
 * One frozen change to the stored shape. `migrate` edits the document in
 * place; the caller hands it a copy.
 */
export interface MigrationStep {
  from: number;
  to: number;
  migrate(document: MigrationDocument): void;
}
