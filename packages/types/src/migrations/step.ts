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
   * older batch's `updateBlock` or `updateBlockLocale` on a block of that type,
   * or its `removeLocale` guard over one, is refused only when its `set`,
   * `unset`, `expect` (or the guard's layer) names one of them.
   *
   * A type in `blockTypes` left out here is refused whole: an `updateBlock`
   * that carries `set` (one with only `unset` or `expect` passes this check
   * and is then validated as usual), every `updateBlockLocale`, and every
   * `removeLocale` guard that names the block.
   *
   * While any step lists `blockTypes`, a wrapper's language path through
   * `children` (a `text`, `set`, `unset` or `expect` key, or a guard layer
   * key, that is `children` or starts with `children.`) is refused whichever child or field it names.
   */
  blockFields?: Readonly<Record<string, readonly string[]>>;
  /** Whether this step changes stored settings fields. */
  settings: boolean;
  migrate(document: MigrationDocument): void;
}
