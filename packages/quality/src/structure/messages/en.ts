import type { PluralString } from "@templatical/types";

const en = {
  "structure.color-invalid": {
    message: "A color can't be read ({field}).",
    suggestion: "Choose it again.",
  },
  "structure.color-non-canonical": {
    message: "A color is saved in an unusual way ({field}).",
    suggestion: "Apply the fix. The color looks the same afterwards.",
  },
  "structure.color-alpha": {
    message:
      "A color is partly transparent ({field}), so it can look different from one email app to another.",
    suggestion: "Choose a solid color.",
  },
  "structure.duplicate-block-id": {
    message: {
      one: "The same block id is used {count} time, so the editor can't tell the blocks apart.",
      other:
        "The same block id is used {count} times, so the editor can't tell the blocks apart.",
    } as PluralString,
    suggestion: "Ask your technical team to give each block its own id.",
  },
  "structure.section-column-mismatch": {
    message:
      'This section contains the wrong number of columns: {actual} instead of {expected} (layout "{layout}").',
    suggestion:
      "Choose a different number of columns, then the number you want.",
  },
  "structure.nested-section": {
    message:
      "This section sits inside another section, so it will be missing from the email.",
    suggestion: "Move it above or below the other one.",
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
      "In Outlook on Windows, the wrapper's background color hides this section's background image.",
    suggestion: "Remove the wrapper's color, or put the image on the wrapper.",
  },
  "structure.nested-background-image": {
    message:
      "This section and its wrapper both have a background image. Outlook on Windows can't layer them and breaks the layout.",
    suggestion: "Keep the image on one of them.",
  },
  "structure.hero-not-applied.columns": {
    message: "A hero needs a single column, so this shows as a normal section.",
    suggestion: "If you want a hero, switch to one column.",
  },
  "structure.hero-not-applied.image": {
    message:
      "A hero needs a background image, so this shows as a normal section.",
    suggestion: "Add a background image, or set the height to “Fit content”.",
  },
  "structure.hero-not-applied.size": {
    message:
      "The size of the background image isn't known, so this hero shows as a normal section.",
    suggestion: "Set a fixed height for the hero.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "There are too many or too few column widths, so the standard widths apply.",
    suggestion: "Enter one width per column.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "One of the column widths isn't a number above 0, so the standard widths apply.",
    suggestion: "Enter a number above 0 for each column.",
  },
  "structure.mobile-override-ignored.type": {
    message:
      "This kind of block has no phone setting for {fields}, so it has no effect.",
    suggestion: "You can leave it, or ask your technical team to remove it.",
  },
  "structure.mobile-override-ignored.value": {
    message:
      "The phone setting for {fields} can't be used, so phones show the same as computers.",
    suggestion: "Enter it again, or reset it.",
  },
  "structure.mobile-override-ignored.hero": {
    message:
      "A hero keeps the same padding on phones, so this phone setting has no effect.",
    suggestion: "Reset the padding for phones.",
  },
  "structure.social-icon-missing-image": {
    message:
      "Icon {iconIndex} has no image, so it will be missing from the email.",
    suggestion: "Add an image, choose a platform, or remove the icon.",
  },
  "structure.table-row-span-mismatch": {
    message:
      "Row {row} is shorter than the table (columns filled: {filled} of {columns}).",
    suggestion: "Add the missing cell, or build the table again.",
  },
};

export default en;
