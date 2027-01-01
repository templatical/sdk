---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: How to fix content that Outlook, Gmail and other email apps don't show or show differently.
---

# Email apps

This page explains how to fix content that some email apps don't show or show differently. Outlook, Gmail, Apple Mail and the others don't all support the same things. What looks right in one can be broken in another.

Almost all of these issues are about **HTML code** that someone added to the email. The normal blocks for text, images, buttons and columns are made to work across email apps.

- **You didn't write the code?** Send the text of the issue and the link to its explanation to the person who did.
- **You don't need the code?** Rebuild that part with normal blocks and delete the HTML block.

Most of these issues name the email apps that have the problem. If none of your readers uses them, you can leave the issue.

## Layout code

### Flex layout {#compat-css-display-flex}

**What it means.** The code arranges things side by side in a way that some email apps don't support.

**Why it matters.** There, things that belong next to each other can end up stacked or out of place.

**How to fix it.** Use a section with two or more columns and put normal blocks in them. In your own code, use a table.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/css-display-flex/) (technical)

### Grid layout {#compat-css-display-grid}

**What it means.** The code arranges things in a grid in a way that some email apps don't support.

**Why it matters.** There, the grid falls apart and its parts appear below each other.

**How to fix it.** Use a section with columns and put normal blocks in them. In your own code, use a table.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/css-display-grid/) (technical)

### Content placed on top of other content {#compat-css-position}

**What it means.** The code moves something to a fixed spot, for example text on top of a picture.

**Why it matters.** Some email apps ignore that, so it appears somewhere else.

**How to fix it.** To put text on an image, use a section with a background image. Otherwise let the parts follow each other.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/css-position/) (technical)

### Text flowing around content {#compat-css-float}

**What it means.** The code pushes something to the left or right, so that other content flows around it.

**Why it matters.** Some email apps don't support it and show the parts below each other.

**How to fix it.** Use a section with two columns: the picture in one, the text in the other. In your own code, use `align` on the table or image.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/css-float/) (technical)

### Width that some apps ignore {#compat-css-width}

**What it means.** The code sets a width in a place where some email apps don't look for it.

**Why it matters.** There, the part can become too wide or too narrow.

**How to fix it.** Use normal blocks, which have their own **Width** setting. In your own code, set the width on a table cell, or use the `width` attribute on an image.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/css-width/) (technical)

### Maximum width that some apps ignore {#compat-css-max-width}

**What it means.** The code limits how wide something may get, in a place where some email apps ignore the limit.

**Why it matters.** There, the part can become wider than the rest of the email.

**How to fix it.** Use normal blocks. In your own code, put the limit on a table.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/css-max-width/) (technical)

## Style code

### Style sheet inside the email {#compat-html-style}

**What it means.** The code contains a list of style rules, such as colours and sizes, in the middle of the email.

**Why it matters.** Some email apps remove the list, and the part loses its look.

**How to fix it.** This needs a change in the code: the styles have to be written directly on each element.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/html-style/) (technical)

### Style sheet from another website {#compat-html-link}

**What it means.** The code loads its styles from another website.

**Why it matters.** Many email apps block that, and the part loses its look.

**How to fix it.** This needs a change in the code: the styles have to be written directly on each element.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/html-link/) (technical)

### Imported style sheet {#compat-css-at-import}

**What it means.** The style rules in the code load more rules from somewhere else.

**Why it matters.** Email apps that don't support it leave those styles out.

**How to fix it.** This needs a change in the code: the styles have to be written directly on each element.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/css-at-import/) (technical)

### Style variable {#compat-css-variables}

**What it means.** The code uses a stand-in for a value, such as "brand colour", instead of the value itself.

**Why it matters.** Some email apps can't look it up, so the colour or size is missing there.

**How to fix it.** This needs a change in the code: the real value has to replace the variable.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/css-variables/) (technical)

## Images

### Background image without a colour {#compat-css-background-image}

**What it means.** The code shows an image behind some content but sets no colour for when the image is missing.

**Why it matters.** Some email apps don't show background images. White text that was meant for a dark photo then stands on white.

**How to fix it.** Use a section with a background image and also choose a background colour your text is readable on. In your own code, add a background colour.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/css-background-image/) (technical)

### Image stored inside the email {#compat-image-base64}

**What it means.** The picture is written into the email itself instead of being loaded from the internet. That often happens when a picture is pasted in.

**Why it matters.** Some email apps don't show such pictures, and they make the email very large.

**How to fix it.** Replace it with an uploaded picture or its web address. Where you do that depends on the block:

- **Image or custom social icon:** **Image URL**.
- **Video:** **Custom Thumbnail**.
- **Section:** the picture under **Background**.
- **HTML or custom block:** the picture is part of the block's code, so ask your technical team if you can't change it yourself.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/image-base64/) (technical)

### Drawing stored as code {#compat-html-svg}

**What it means.** The code contains a drawing, often an icon or a logo, as SVG.

**Why it matters.** Some email apps leave the drawing out.

**How to fix it.** Save the drawing as a PNG or JPEG file and add it with an image block.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/html-svg/) (technical)

## Interactive content

### Video player {#compat-html-video}

**What it means.** The code puts a video player into the email.

**Why it matters.** Most readers can't play a video inside an email. Depending on the app, they see a picture or nothing.

**How to fix it.** Use a video block. It shows a preview picture, and a click opens the video on its website.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/html-video/) (technical)

### Audio player {#compat-html-audio}

**What it means.** The code puts an audio player into the email.

**Why it matters.** Many email apps don't show it.

**How to fix it.** Link to the page where people can listen, for example with a button that says "Listen to the episode".

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/html-audio/) (technical)

### Form {#compat-html-form}

**What it means.** The code contains a form, with fields people are meant to fill in inside the email.

**Why it matters.** In some email apps the form is missing or can't be sent.

**How to fix it.** Put the form on a web page and add a button that leads to it.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/html-form/) (technical)

### Embedded object {#compat-html-object}

**What it means.** The code embeds another file, such as a document or an old type of animation.

**Why it matters.** Some email apps don't show it.

**How to fix it.** Use an image that links to the file or to a web page.

**Read more:** [Which email apps support it, on Can I email](https://www.caniemail.com/features/html-object/) (technical)

### Embedded web page {#compat-html-iframe}

> *Most email clients block &lt;iframe> elements, so this content doesn't show.*

**What it means.** The code shows part of another website inside the email, such as a map.

**Why it matters.** Most email apps block this, so readers see nothing.

**How to fix it.** Use a picture of the content that links to the website.

### Program code {#compat-html-script}

> *Email clients don't run JavaScript, so this &lt;script> element does nothing.*

**What it means.** The code contains a small program.

**Why it matters.** Email apps never run programs, for safety reasons. Whatever it should do won't happen.

**How to fix it.** Remove it. If something should react to a click, put it on a web page and link to it.

## Size

### Email cut off by Gmail {#compat-gmail-clipping}

> *This email's HTML is 110 KB. Gmail clips messages over about 102 KB and shows the rest only after a click, and sending services add tracking links before Gmail measures.*

**What it means.** The text and code of your email are close to or over the size Gmail shows in full. You see this after selecting **Check size** in the Issues tab. Pictures loaded from the internet don't count.

**Why it matters.** Gmail cuts off the rest behind a small link. That is often where your contact details and the unsubscribe link are.

**How to fix it**

- Shorten the email, or move long parts to a web page and link to it.
- Use fewer blocks. Each one adds code.
- Upload pictures that were pasted in, so that they aren't stored inside the email.

Then select **Check again**.
