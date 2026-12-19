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
 * whole pixels. An inlined rule sets that width as the column's `max-width`.
 * The cap stays on at desktop in every client, so clients that read `<style>`
 * but skip media queries keep columns side by side. A rule in the kept
 * `<style>` lifts the cap only on narrow screens, letting stacked columns
 * fill the phone. At desktop, clients with media query support apply both
 * MJML's percentage width and the floored cap; the cap may leave under a
 * pixel of slack per column. Outlook on Windows uses MJML's conditional
 * tables and ignores both rules.
 *
 * Widths are floored, so the columns' caps never add up to more than the
 * section's box and the last column never wraps.
 */

/** Prefix of the column width class; the import-mjml importer mirrors it. */
export const COLUMN_WIDTH_CSS_CLASS_PREFIX = "tpl-col-";

/**
 * One pixel below MJML's 480px desktop breakpoint. The renderer emits no
 * mj-breakpoint; if a custom breakpoint is supported, this must follow it.
 */
export const COLUMN_RESET_MAX_WIDTH_PX = 479;

/** The class a column of `px` desktop pixels carries. */
export function columnWidthClass(px: number): string {
  return `${COLUMN_WIDTH_CSS_CLASS_PREFIX}${px}`;
}

export interface ColumnWidthRules {
  /** Rules for the inlined `<mj-style>`: one `max-width` per width. */
  inline: string;
  /** The narrow-screen rule for the kept `<mj-style>` that lifts every cap. */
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
  const reset = `@media only screen and (max-width: ${COLUMN_RESET_MAX_WIDTH_PX}px) {\n        ${selectors} { max-width: 100% !important; }\n      }`;
  return { inline, reset };
}
