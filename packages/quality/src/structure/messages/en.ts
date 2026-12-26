import type { PluralString } from "@templatical/types";

const en = {
  "structure.color-invalid": {
    message: "Colour field {field} cannot be read.",
    suggestion: "Use a hex, RGB, or CSS named colour, or remove the field.",
  },
  "structure.color-non-canonical": {
    message: "Colour field {field} is not in canonical form.",
    suggestion: "Apply the fix to store the canonical colour.",
  },
  "structure.color-alpha": {
    message:
      "Colour field {field} has partial alpha. It renders consistently only where the email client supports alpha.",
    suggestion: "Choose a solid hex colour for consistent rendering.",
  },
  "structure.duplicate-block-id": {
    message: {
      one: "Block id appears {count} time in the tree.",
      other: "Block id appears {count} times in the tree.",
    } as PluralString,
    suggestion: "Give each block a unique id.",
  },
  "structure.section-column-mismatch": {
    message:
      'Section uses layout "{layout}" (expects {expected} columns) but has {actual}.',
    suggestion:
      "Restore {expected} columns or choose a matching layout to repair the corrupted state.",
  },
  "structure.nested-section": {
    message:
      "Section is nested inside another section. Sections cannot nest; the renderer will misbehave.",
    suggestion: "Move the inner section outside its parent.",
  },
  "structure.empty-section": {
    message: "Section has no blocks.",
    suggestion: "Remove it or add content.",
  },
  "structure.empty-column": {
    message: "Column {columnIndex} of this section is empty.",
    suggestion: "Add content or reduce the column count.",
  },
  "structure.wrapper-color-over-background-image": {
    message:
      "Outlook on Windows paints the wrapper's background color over this section's background image.",
    suggestion: "Remove the wrapper color or put the image on the wrapper.",
  },
  "structure.nested-background-image": {
    message:
      "This section and its wrapper both have a background image. Outlook on Windows can't layer them and breaks the layout.",
    suggestion: "Keep the image on one of them.",
  },
  "structure.hero-not-applied.columns": {
    message:
      "Hero mode needs a one-column section, so this section renders as a regular one.",
    suggestion: "Switch it back to one column, or turn hero mode off.",
  },
  "structure.hero-not-applied.image": {
    message:
      "Hero mode needs a background image, so this section renders as a regular one until it has one.",
    suggestion: "Add a background image or turn hero mode off.",
  },
  "structure.hero-not-applied.size": {
    message:
      "Hero mode can't match this background image's shape because its size is unknown (a merge-tag URL, or an image the editor didn't measure), so the section renders as a regular one.",
    suggestion: "Give it a fixed height, or set the image file's size.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "These column widths don't match the section's column count, so the layout's split is used.",
    suggestion: "Give one width per column, or remove the widths.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "These column widths include a value that isn't a finite number above 0, so the layout's split is used.",
    suggestion: "Use a positive number for each column, or remove the widths.",
  },
  "structure.mobile-override-ignored.type": {
    message:
      "The mobile {fields} doesn't apply to this block type, so phones ignore it.",
    suggestion: "Remove it from the block's mobile overrides.",
  },
  "structure.mobile-override-ignored.value": {
    message:
      "The mobile {fields} isn't a usable value, so phones show the desktop value.",
    suggestion:
      "Use a font size above 0, left, center or right, or a padding with all four sides.",
  },
  "structure.mobile-override-ignored.hero": {
    message:
      "A hero keeps its desktop padding on phones, because the padding sizes the hero.",
    suggestion: "Remove the mobile padding, or turn hero mode off.",
  },
  "structure.social-icon-missing-image": {
    message: "Icon {iconIndex} is a custom icon with no image.",
    suggestion: "Add an image URL, or choose a platform or remove the icon.",
  },
  "structure.table-row-span-mismatch": {
    message:
      "Row {row} ends before the table's edge: its cells span {filled}, the table {columns}.",
    suggestion:
      "Add a cell or widen a cell's span so the row fills every column.",
  },
};

export default en;
