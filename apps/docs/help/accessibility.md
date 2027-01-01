---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: How to fix issues with images, headings, text and buttons, so that everyone can read your email.
---

# Readability and accessibility

This page explains how to fix issues with images, headings, link texts, text and buttons, so that everyone can read your email. Some of your readers see poorly, and some have the email read aloud by a screen reader. Many more read it on a phone in the sun, or with images switched off. These fixes help all of them.

If an issue has a **Jump to block** button, start there. It selects the right block and opens its settings on the right.

## Images

### Missing image description {#a11y-img-missing-alt}

> *Image is missing alt text.*

**What it means.** The image has no description, also called alt text. Readers don't see that text while the image shows.

**Why it matters.** Many email apps hide images until the reader allows them, and show the description instead. Screen readers read it aloud. Without it, both get nothing.

**How to fix it**

- Write what the image tells the reader in **Alt Text**, for example "Two people hiking above the clouds".
- If the image is only decoration, such as a wavy line, turn on **Decorative image**.

**Read more:** [Good image descriptions, by the W3C](https://www.w3.org/WAI/tutorials/images/)

### File name as image description {#a11y-img-alt-is-filename}

> *Alt text looks like a filename ("IMG_1234.jpg").*

**What it means.** The image description is the name of the file. That often happens when an image is uploaded.

**Why it matters.** A screen reader reads "I M G 1 2 3 4 dot J P G" aloud. Readers with images switched off see the same.

**How to fix it.** Replace the text in **Alt Text** with a short description of what the image shows.

### Long image description {#a11y-img-alt-too-long}

> *Alt text is 180 characters.*

**What it means.** The description is longer than the limit shown in the issue.

**Why it matters.** Screen readers read it in one go, and the listener can't skip ahead or go back a sentence.

**How to fix it.** Shorten **Alt Text** to one sentence. If the details matter, put them in the email as normal text, where everyone can read them.

### Description on a decorative image {#a11y-img-decorative-needs-empty-alt}

> *Decorative image has alt text.*

**What it means.** The image is marked as decoration, but it also has a description. The two contradict each other.

**How to fix it**

- If the image is only decoration, select **Fix**. It clears the description.
- If the image says something, turn off **Decorative image** and keep the description.

### Linked image that doesn't name its destination {#a11y-img-linked-no-context}

> *This linked image's alt text doesn't say where the link goes.*

**What it means.** The image is a link. Its description says what is in the picture, but not what opens.

**Why it matters.** For someone who can't see the image, the description is the whole link. "Red shoes" doesn't say whether it opens a shop, an article or a larger photo.

**How to fix it.** Say in **Alt Text** what happens, for example "Shop red shoes" instead of "Red shoes".

### Social icon without a description {#a11y-social-icon-missing-alt}

> *Icon 2 has no alt text, so screen readers can't say where it leads.*

**What it means.** One of your own social icons has no description.

**Why it matters.** The icon is the only thing in that link. Without a description, a screen reader can't say where it leads.

**How to fix it.** Find the icon in the block's settings. The issue shows which one it is, counted from the first. Enter a name in **Alt Text**, such as "Our podcast".

## Headings

### Empty heading {#a11y-heading-empty}

> *Heading is empty.*

**What it means.** There is a title block without any text.

**Why it matters.** It leaves a gap in the email, and a screen reader announces a heading and then says nothing.

**How to fix it.** Type a heading, or delete the block.

### Skipped heading level {#a11y-heading-skip-level}

> *This heading jumps from Heading 1 to Heading 3.*

**What it means.** A heading is more than one step smaller than the one before it, for example Heading 1 followed by Heading 3.

**Why it matters.** Screen readers use the levels like a table of contents. A skipped level sounds as if a part is missing.

**How to fix it.** Choose the next level down in **Heading Level**. After Heading 1 comes Heading 2.

### More than one main heading {#a11y-heading-multiple-h1}

> *The email has more than one main heading (Heading 1).*

**What it means.** Heading 1 is used more than once.

**Why it matters.** Heading 1 is the title of the whole email. With two of them, a screen reader can't tell which one names the message.

**How to fix it.** Keep Heading 1 for the most important heading and set **Heading Level** to Heading 2 for the others.

## Link text

### Link without text {#a11y-link-empty}

> *This block contains a link without any text.*

**What it means.** The block contains a link without a name: it has no words, and no image with a description. Often it was left over after text was deleted, and there is nothing to click.

**How to fix it**

1. Click into the text and look for a stray link, often at the start or end of a line.
2. Write text for it, or click the link button in the toolbar and choose **Remove Link**.
3. If you can't find it, delete the line and type it again.

If the link holds an image instead, give the image a description.

### Vague link text {#a11y-link-vague-text}

> *Link text "click here" is vague.*

**What it means.** The words people click are "click here", "read more" or similar. On their own, they don't say what opens.

**Why it matters.** Many people skim an email and only look at the links. Screen readers can read the links out as a list, without the text around them. A list of "click here, click here, click here" helps nobody.

**How to fix it.** Change the clicked words so that they name what opens.

| Instead of | Write |
|---|---|
| To see our spring offers, **click here**. | See **our spring offers**. |
| The programme is online. **Read more** | Read **the full conference programme** |

### Link without a destination {#a11y-link-href-empty}

> *A link in this block leads nowhere.*

**What it means.** The text looks like a link, but no address is set.

**Why it matters.** The reader clicks and nothing happens.

**How to fix it.** Select the linked words and click the link button in the toolbar. Enter the address in **URL**. If it shouldn't be a link, choose **Remove Link**.

### Unprotected link to a new tab {#a11y-link-target-blank-no-rel}

> *A link that opens a new tab is missing a safety setting (rel="noopener").*

**What it means.** A small technical safety note is missing from a link that opens in a new tab. It usually comes from text that was copied in from somewhere else.

**How to fix it.** Select **Fix**. Nothing changes for your readers.

### Link inside another link {#a11y-link-nested-anchor}

> *Two links overlap, so readers may end up in the wrong place.*

**What it means.** Two links overlap. This usually comes from text that was copied in.

**Why it matters.** Email apps handle it differently, so readers may end up in the wrong place.

**How to fix it.** Select the linked words, click the link button in the toolbar and choose **Remove Link**. Then add one link again.

## Text

### Long text in capitals {#a11y-text-all-caps}

> *A long text in capital letters is hard to read.*

**What it means.** A longer piece of text is written in capital letters only.

**Why it matters.** Words in capitals all have the same shape, which makes them slower to read. To many people it also feels like shouting.

**How to fix it.** Write the text normally, and use bold where something should stand out. Short labels such as "NEW" are fine.

### Justified text {#a11y-text-justified}

> *Justified text has uneven gaps between words, which makes it hard to read.*

**What it means.** The text is stretched so that both edges are straight.

**Why it matters.** The gaps between words become uneven, especially on a phone. That makes lines hard to follow, above all for people with dyslexia or weak eyesight.

**How to fix it.** Select **Fix**, or choose **Align Left** yourself.

### Low heading contrast {#a11y-text-low-contrast}

> *This heading is hard to read because its color is too close to the background (contrast 1.92).*

**What it means.** The heading's colour is too close to the colour behind it, like light grey on white. The number shows how strong the difference is: 1 means none at all, 21 is black on white.

**Why it matters.** Readers with weak eyesight may not be able to read it, and neither may anyone reading on a phone in bright sunlight.

**How to fix it**

1. Choose a darker **Color**. On a dark background, choose a lighter one.
2. Check that the issue disappears. This check expects at least 3 for Heading 1 and 2, because they are usually large, and 4.5 for smaller headings. If you made a Heading 1 or 2 small, aim for 4.5 as well.

If it has to be your brand colour, change the background or use a larger heading.

**Read more:** [Why contrast matters, by the W3C](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum) (technical)

### Small text {#a11y-text-too-small}

> *Text is 11px.*

**What it means.** The text is smaller than the minimum shown in the issue.

**Why it matters.** It is hard to read on a phone, and some email apps enlarge small text on their own, which can shift the layout.

**How to fix it.** Choose a larger **Font Size**.

## Buttons

### Vague button text {#a11y-button-vague-label}

> *Button label "Submit" is vague.*

**What it means.** The button says "Click here", "Submit", "OK" or similar.

**Why it matters.** The button is usually the most important thing in an email. Readers should know what they get before they click.

**How to fix it.** Name the result in **Text**: "Book my ticket", "Download the guide", "Confirm my address".

### Small button {#a11y-button-touch-target}

> *The button is about 30px high, which is small for a finger.*

**What it means.** The button is lower than the height a finger needs.

**Why it matters.** On a phone, people miss it or hit something next to it.

**How to fix it.** Choose a larger **Font Size** until the issue disappears. If the text gets too big, delete the button and add a new one. New buttons usually have enough room around the text.

### Low button contrast {#a11y-button-low-contrast}

> *The button text is hard to read because its color is too close to the button's (contrast 2.10).*

**What it means.** The text on the button is too close in colour to the button itself.

**Why it matters.** People can't read what the button does.

**How to fix it.** Choose a darker or lighter **Text Color**, or change **Background**. Most buttons need a contrast of at least 4.5, and buttons with very large text at least 3.

**Read more:** [Why contrast matters, by the W3C](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum) (technical)

## Inbox preview

### Missing preheader {#a11y-missing-preheader}

> *The preheader, the preview text after the subject line, is empty.*

**What it means.** The preheader is the short text most inboxes show after the subject line. Yours is empty.

**Why it matters.** The inbox then takes the first words it finds in the email. Often that is something like "View in browser".

**How to fix it.** Open the **Settings** tab and fill in **Preheader Text**. Use one short sentence that adds to the subject instead of repeating it. If you can't find the field, your company may set this text elsewhere.
