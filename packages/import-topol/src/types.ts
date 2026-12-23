/**
 * Type definitions for the Topol.io importer.
 *
 * The report types are the shared contract in `@templatical/types`,
 * re-exported here for callers and for this package's own imports.
 */
export type {
  ConversionStatus,
  ImportReport,
  ImportReportEntry,
  ImportResult,
} from "@templatical/types";

/** A Topol attribute value. Topol writes explicit `null` for "unset". */
export type TopolAttrValue = string | number | boolean | null | undefined;

/**
 * One node of a Topol design tree.
 *
 * `content` sits at the top level rather than inside `attributes`, and carries
 * rich-text HTML for `mj-text` and a button label for `mj-button`.
 */
export interface TopolNode {
  tagName: string;
  attributes?: Record<string, TopolAttrValue | Record<string, TopolAttrValue>>;
  children?: TopolNode[];
  content?: string;
  uid?: string;
  [key: string]: unknown;
}

/** The design root — the node whose `tagName` is `mj-global-style`. */
export interface TopolTranslation {
  content?: string;
  attributes?: Record<string, TopolAttrValue>;
}

export interface TopolLanguage {
  key: string;
  primary?: boolean;
  translations?: Record<string, TopolTranslation>;
}

export interface TopolDesign extends TopolNode {
  langs?: TopolLanguage[];
  tagName: string;
  fonts?: unknown;
  style?: unknown;
}
