/**
 * Type definitions for the Chamaileon importer.
 *
 * The report types are the shared contract in `@templatical/types`,
 * re-exported here for callers and for this package's own imports.
 *
 * The node type is loose on purpose. Email JSON 2.0.0 and 4.1.0 disagree on
 * key names; a strict 4.1 interface would reject every 2.0 document. Mappers
 * read through the helpers in `normalize.ts` / `attribute-parser.ts`.
 */
export type {
  ConversionStatus,
  ImportReport,
  ImportReportEntry,
  ImportResult,
} from "@templatical/types";

/** Document-level design token (`variables[]` in 4.x). */
export interface ChamaileonVariable {
  name?: string;
  value?: unknown;
  type?: string;
  reference?: string;
  default?: unknown;
}

/**
 * One node of a Chamaileon document tree.
 *
 * `type` discriminates. `style` keys are kebab-case in 2.0 and camelCase in
 * 4.x; `attrs` holds content (`text`, `href`, `src`, `lineStyle`).
 */
export interface ChamaileonNode {
  eid?: string;
  type?: string;
  attrs?: Record<string, unknown>;
  style?: Record<string, unknown>;
  children?: ChamaileonNode[];
  placeholder?: ChamaileonNode[];
  customData?: unknown;
  version?: string;
  [key: string]: unknown;
}

/** The `getDocument()` object. */
export interface ChamaileonDocument {
  body?: ChamaileonNode;
  variables?: ChamaileonVariable[];
  components?: unknown[];
  title?: string;
  previewText?: string;
  subjectLine?: string;
  fontFiles?: Record<string, string>;
  [key: string]: unknown;
}
