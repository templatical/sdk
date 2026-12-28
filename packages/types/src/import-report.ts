import type { CustomFont } from "./config";
import type { TemplateContent } from "./template";

/**
 * How one source item landed in the imported template.
 *
 * `converted` means it mapped to a block with nothing the report needs to
 * name. `approximated` means it mapped, and `note` names the loss.
 * `html-fallback` means it was kept as an HTML block. `skipped` means it
 * produced no block.
 */
export type ConversionStatus =
  "converted" | "approximated" | "html-fallback" | "skipped";

/**
 * One row of an importer's report: a source item and the block it became.
 */
export interface ImportReportEntry {
  /** The source module, content type, or tag. */
  sourceType: string;
  /** The block produced, or `null` when the item was skipped. */
  blockType: string | null;
  /** How the item was converted. */
  status: ConversionStatus;
  /** What was lost, clamped, or dropped. Absent when nothing needs naming. */
  note?: string;
}

/**
 * The report returned with every import.
 */
export interface ImportReport {
  /** One entry per source item the importer considered. */
  entries: ImportReportEntry[];
  /** Document-level notes that are not tied to one entry. */
  warnings: string[];
  /** Counts of each {@link ConversionStatus}. */
  summary: {
    /** How many entries the report holds. */
    total: number;
    /** Entries whose status is `converted`. */
    converted: number;
    /** Entries whose status is `approximated`. */
    approximated: number;
    /** Entries whose status is `html-fallback`. */
    htmlFallback: number;
    /** Entries whose status is `skipped`. */
    skipped: number;
  };
}

/**
 * What every `convert…Template` function returns.
 */
export interface ImportResult {
  /** The Templatical template. */
  content: TemplateContent;
  /** What converted, what was approximated, and what was skipped. */
  report: ImportReport;
  /**
   * Web fonts the source named. An empty array when the source names none.
   * A host passes the array to the editor's `fonts.customFonts` and to render.
   */
  customFonts: CustomFont[];
}
