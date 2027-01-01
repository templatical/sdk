---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: How to fix issues with sections, columns, background images, colours, tables and phone settings in an email.
---

# Layout

This page explains how to fix issues with sections and columns, backgrounds, colours, tables and the settings for phones.

If an issue has a **Jump to block** button, start there. It selects the right block and opens its settings on the right.

A few of them can't be fixed in the editor. They point to a problem in how the email was created or brought in from another tool, and the text says so.

## Sections and columns

### Empty section {#structure-empty-section}

> *Section has no blocks.*

**What it means.** There is a section with nothing in it.

**Why it matters.** Readers see an empty gap.

**How to fix it.** Add something to the section, or select **Fix** to remove it. While you work on a translation, **Fix** isn't offered here: switch to the default language to remove the section.

### Empty column {#structure-empty-column}

> *Column 2 of this section is empty.*

**What it means.** One of the columns in this section has nothing in it.

**Why it matters.** The content looks off-centre on a computer. On a phone, where columns move below each other, it can leave a gap.

**How to fix it.** Put something in the column, or choose fewer **Columns** for the section.

### Section inside another section {#structure-nested-section}

> *This section sits inside another section, so it will be missing from the email.*

**What it means.** A section sits inside a column of another section. Emails can't be built that way.

**Why it matters.** The inner section is missing from the email you send.

**How to fix it.** Drag the inner section out, so that it stands above or below the other one. If that doesn't work, rebuild its content in a new section and delete the old one.

### Mismatched number of columns {#structure-section-column-mismatch}

> *This section contains the wrong number of columns: 3 instead of 2 (layout "2").*

**What it means.** The section is set to one number of columns but contains a different number. This doesn't happen through normal editing. It usually comes from an import.

**How to fix it.** In the section's settings, choose a different number of **Columns**, then the number you want. With fewer columns, the content of the removed ones moves into the last column, so check the section afterwards. If the issue stays, build the section again and tell your technical team.

### Unused column widths {#structure-column-widths-ignored}

**What it means.** The section has its own column widths, but they can't be used: there are too many or too few of them, or one isn't a valid number. The email uses the standard widths instead.

**How to fix it.** Enter a new width under **Column widths**. The editor then sets all widths of the section. To go back to the standard widths, choose a different number of **Columns**, then the number you want. Here too, choosing fewer columns moves the content of the removed ones into the last column.

## Backgrounds and hero sections

### Background image covered in Outlook {#structure-wrapper-color-over-background-image}

> *In Outlook on Windows, the wrapper's background color hides this section's background image.*

**What it means.** The section has a background image, and the wide band around it, the wrapper, has a background colour.

**Why it matters.** Outlook on Windows paints the colour over the image, so the image disappears there. Other email apps show both.

**How to fix it.** Remove the wrapper's background colour, or put the image on the wrapper instead of the section.

### Two background images on top of each other {#structure-nested-background-image}

> *This section and its wrapper both have a background image. Outlook on Windows can't layer them and breaks the layout.*

**What it means.** The section has a background image, and so does the wide band around it, the wrapper.

**Why it matters.** Outlook on Windows can't show one image on top of another, and the layout breaks.

**How to fix it.** Remove one of the two images.

### Hero section shown as a normal section {#structure-hero-not-applied}

**What it means.** This section is set up as a hero: a large image with your content on top, as high as the image or a height you chose. Something a hero needs is missing, so readers see a normal section.

**How to fix it.** The issue says what is missing:

- **It has more than one column.** Set **Columns** to **1 Column**.
- **It has no background image.** Add one under **Background**.
- **The size of the image isn't known.** Set **Height** to **Fixed** and enter a height.

If you don't need a hero, set **Height** to **Fit content**. You see this setting only while the section has one column. A section that should keep several columns can stay as it is: readers see a normal section, and only this message remains.

## Colours

### Unreadable colour {#structure-color-invalid}

> *A color can't be read (backgroundColor).*

**What it means.** A colour is written in a way that can't be understood.

**Why it matters.** Email apps may show a different colour or none at all.

**How to fix it.** Choose the colour again with the colour picker. The issue names the setting it belongs to.

### Unusual way of writing a colour {#structure-color-non-canonical}

> *A color is saved in an unusual way (backgroundColor).*

**What it means.** The colour is fine, but it is saved in an unusual way.

**How to fix it.** Select **Fix**. The colour looks the same afterwards.

### Partly transparent colour {#structure-color-alpha}

> *A color is partly transparent (backgroundColor), so it can look different from one email app to another.*

**What it means.** The colour lets some of the background show through.

**Why it matters.** Not every email app can do that, so the colour may look different from app to app.

**How to fix it.** Choose a solid colour that looks like the mix you want. If small differences are fine, you can leave it.

## Phones

### Unused phone setting {#structure-mobile-override-ignored}

**What it means.** The block has a special setting for phones that has no effect there. For this setting, phones use the same value as computers.

**How to fix it.** The issue says which setting it is:

- **The value can't be used.** Enter it again in the block's settings for phones.
- **It is the padding of a hero section.** A hero keeps the same padding everywhere. Remove the phone setting with the reset button under **Mobile**.
- **The setting doesn't fit this kind of block.** You can't change this in the editor. It does no harm, and your technical team can remove it.

## Icons and tables

### Social icon without an image {#structure-social-icon-missing-image}

> *Icon 2 has no image, so it will be missing from the email.*

**What it means.** One of your own social icons has no image.

**Why it matters.** The icon and its link are missing from the email you send.

**How to fix it.** Add an image to the icon, choose one of the ready-made platforms, or remove the icon.

### Table row with too few cells {#structure-table-row-span-mismatch}

> *Row 3 is shorter than the table (columns filled: 2 of 3).*

**What it means.** One row of the table is shorter than the others. This usually comes from an import.

**Why it matters.** The table has a ragged edge on the right.

**How to fix it.** Build the table again in a new table block: set its **Rows** and **Columns**, then copy the texts over.

## Technical problems

### Block with a duplicate ID {#structure-duplicate-block-id}

> *The same block id is used 2 times, so the editor can't tell the blocks apart.*

**What it means.** Every block has a hidden number, and two blocks have the same one. You didn't cause this. It usually comes from an import or another program.

**Why it matters.** The editor can't tell the two apart, so a change to one may affect the other.

**How to fix it.** This can't be fixed safely in the editor, because deleting one block may remove the other. Ask your technical team, and don't change the two blocks until then.
