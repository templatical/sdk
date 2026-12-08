import type { MigrationDocument, MigrationStep } from "./step";

/**
 * 0 → 1: the first versioned shape. Every template written before 1.0 carries
 * no `schemaVersion`; this step only marks it.
 *
 * Frozen once 1.0 is released: a step never imports from the rest of the
 * package, so a later change to a shared helper cannot change what it does.
 */
export const step001: MigrationStep = {
  from: 0,
  to: 1,
  migrate(_document: MigrationDocument): void {},
};
