/**
 * Side-by-side columns in clients that drop `<style>`.
 *
 * MJML writes every column of a stacking section as `display:inline-block;
 * width:100%` and puts them side by side only from a `<style>` rule
 * (`@media (min-width:480px) { .mj-column-per-50 { width:50% !important } }`).
 * A client without `<style>` (Gmail with a non-Google account, GMX, WEB.DE,
 * SFR, LaPoste) therefore stacks every multi-column section, on desktop too.
 *
 * Each such column carries `css-class="tpl-col-<px>"`, its desktop width in
 * whole pixels. An inlined rule writes that width as the column's
 * `max-width`, so without `<style>` the full-width columns cap at their
 * desktop widths and sit side by side where they fit, and stack at those
 * widths on a narrow screen. A rule in the kept `<style>` lifts the cap at
 * every width, so a client that reads `<style>` lays columns out exactly as
 * MJML does without it (the floored cap would otherwise leave up to a pixel
 * of slack per column on desktop). Outlook on Windows lays columns out with
 * MJML's conditional tables and ignores both.
 *
 * Widths are floored, so the columns' caps never add up to more than the
 * section's box and the last column never wraps.
 */

/** Prefix of the column width class; the import-mjml importer mirrors it. */
export const COLUMN_WIDTH_CSS_CLASS_PREFIX = "tpl-col-";

/** The class a column of `px` desktop pixels carries. */
export function columnWidthClass(px: number): string {
  return `${COLUMN_WIDTH_CSS_CLASS_PREFIX}${px}`;
}

export interface ColumnWidthRules {
  /** Rules for the inlined `<mj-style>`: one `max-width` per width. */
  inline: string;
  /** The rule for the kept `<mj-style>` that lifts every cap. */
  reset: string;
}

/**
 * The rules for the collected column widths. Empty strings when there are
 * none, so a template without a stacking multi-column section renders as before.
 */
export function columnWidthRules(widths: Iterable<number>): ColumnWidthRules {
  const sorted = [...new Set(widths)].sort((a, b) => a - b);
  if (sorted.length === 0) return { inline: "", reset: "" };
  const inline = sorted
    .map((px) => `.${columnWidthClass(px)} { max-width: ${px}px; }`)
    .join("\n      ");
  const selectors = sorted.map((px) => `.${columnWidthClass(px)}`).join(", ");
  const reset = `${selectors} { max-width: 100% !important; }`;
  return { inline, reset };
}
