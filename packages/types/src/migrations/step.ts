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
  /** Block types whose stored fields this step changes. */
  blockTypes: readonly string[];
  /**
   * For a type in `blockTypes`, the top-level fields this step changes. An
   * older batch's patch on a block of that type is refused only when it names
   * one of them; a type left out here refuses every older patch.
   */
  blockFields?: Readonly<Record<string, readonly string[]>>;
  /** Whether this step changes stored settings fields. */
  settings: boolean;
  migrate(document: MigrationDocument): void;
}
