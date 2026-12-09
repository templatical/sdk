import { step001 } from "./001-table-cells-html";
import type { MigrationStep } from "./step";

/** Every step, in order. `steps[i].from === i` and `steps[i].to === i + 1`. */
export const MIGRATION_STEPS: readonly MigrationStep[] = [step001];

export type { MigrationDocument, MigrationStep } from "./step";
