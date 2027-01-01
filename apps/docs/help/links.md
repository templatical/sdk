---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: How to fix links in an email that lead nowhere, contain a typing mistake or only work on your own computer.
---

# Links

This page explains how to fix links that won't work once the email has been sent. A link can work on your computer and still fail for everyone else.

If an issue has a **Jump to block** button, start there. The link may be in the text, on a button, on an image, in a menu or behind a social icon.

After fixing a link, send yourself a test email and click it.

## Blocked script link {#link-javascript-protocol}

> *This link contains program code ("javascript:") and is removed for safety before sending.*

**What it means.** The link doesn't lead to a page. It contains program code.

**Why it matters.** Code in links is a known trick in harmful emails, so it is removed before sending and the link does nothing.

**How to fix it.** Enter the address of a normal web page, or remove the link. If you didn't add this yourself, tell your technical team.

## Unsupported kind of link {#link-unsupported-protocol}

> *Most email apps don't open links that start with "file:".*

**What it means.** The address starts with something other than a web address, an email address or a phone number. Addresses that start with `file:` point to your own computer.

**Why it matters.** Most email apps don't open such links.

**How to fix it.** Use one of these:

| To open | Write |
|---|---|
| A web page | `https://www.example.com` |
| A new email | `mailto:hello@example.com` |
| A phone call | `tel:+4930123456` |
| A text message | `sms:+4930123456` |

To share a file, upload it somewhere first and link to its web address.

## Broken email link {#link-malformed-mailto}

> *The email address in this link is incomplete or has a typing mistake.*

**What it means.** The link should start a new email, but the address in it is incomplete or has a typing mistake.

**How to fix it.** Write `mailto:` followed by the full address, without a space: `mailto:hello@example.com`.

## Broken phone link {#link-malformed-tel}

> *The phone number in this link can't be dialed.*

**What it means.** The link should start a call, but it contains letters or other characters that can't be dialled, or no number at all.

**How to fix it.** Write `tel:` followed by the number with its country code: `tel:+4930123456`. Keep words such as "ext." out of the link and put them in the text.

## Link to a test website {#link-localhost-or-staging}

> *staging.example.com looks like a test website that your readers may not be able to open.*

**What it means.** The address looks like an internal or test version of a website.

**Why it matters.** It may open for you and your colleagues, but your readers may see an error.

**How to fix it.** Open the page on your public website, copy its address and use that one. If you believe the address is public, ask your technical team: they can adjust the list this check uses.

## Incomplete web address {#link-relative-url}

> *The address "/offers" is incomplete, so the link won't work in an email.*

**What it means.** Only the end of the address is there, without the name of the website.

**Why it matters.** On a website, the browser knows which site it is on. An email doesn't, so the link leads nowhere.

**How to fix it.** Use the whole address, starting with `https://`: `https://www.example.com/offers`.
