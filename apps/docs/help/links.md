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

> *URL uses the "javascript:" protocol, which can execute arbitrary script and is stripped at render time for safety.*

**What it means.** The link doesn't lead to a page. It contains program code.

**Why it matters.** Code in links is a known trick in harmful emails, so it is removed before sending and the link does nothing.

**How to fix it.** Enter the address of a normal web page, or remove the link. If you didn't add this yourself, tell your technical team.

## Unsupported kind of link {#link-unsupported-protocol}

> *URL uses the "file" protocol, which most email clients do not support.*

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

> *mailto: link is malformed.*

**What it means.** The link should start a new email, but the address in it is incomplete or has a typing mistake.

**How to fix it.** Write `mailto:` followed by the full address, without a space: `mailto:hello@example.com`.

## Broken phone link {#link-malformed-tel}

> *tel: link contains characters that are not digits, +, spaces, dashes, parentheses, or dots.*

**What it means.** The link should start a call, but it contains letters or other characters that can't be dialled, or no number at all.

**How to fix it.** Write `tel:` followed by the number with its country code: `tel:+4930123456`. Keep words such as "ext." out of the link and put them in the text.

## Link to a test website {#link-localhost-or-staging}

> *URL host "staging.example.com" matches a non-production pattern.*

**What it means.** The link leads to an internal or test version of a website.

**Why it matters.** It may open for you and your colleagues, but your readers see an error.

**How to fix it.** Open the page on your public website, copy its address and use that one. If you believe the address is public, ask your technical team: they can adjust the list this check uses.

## Incomplete web address {#link-relative-url}

> *URL "/offers" is relative. A sent email has no page address to resolve it against, so the link breaks.*

**What it means.** Only the end of the address is there, without the name of the website.

**Why it matters.** On a website, the browser knows which site it is on. An email doesn't, so the link leads nowhere.

**How to fix it.** Use the whole address, starting with `https://`: `https://www.example.com/offers`.
