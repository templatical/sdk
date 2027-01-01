---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: How to fix content that makes an email look suspicious to spam filters.
---

# Spam filters

This page explains how to fix content that makes an email look suspicious to spam filters. They look for patterns that are common in junk and fraud emails, and such patterns can also end up in a perfectly honest email.

Fixing them doesn't guarantee that your email reaches the inbox. That also depends on who sends it and on how people react to your emails.

If an issue has a **Jump to block** button, start there.

## Link text that shows a different address {#deliverability-link-text-domain-mismatch}

> *The link text shows www.example.com, but the link goes to click.example.net. Spam filters flag links like this as phishing.*

**What it means.** The text shows one web address, but the link opens another one.

**Why it matters.** This is how fraud emails trick people, so spam filters take it very seriously.

**How to fix it.** Use words instead of an address: "Visit our website" instead of "www.example.com". Or make the address in the text match the link.

## Shortened link {#deliverability-url-shortener}

> *This link goes through the URL shortener bit.ly. Spam filters treat shortener links with suspicion because they hide the destination.*

**What it means.** The link uses a service that makes addresses shorter, such as bit.ly.

**Why it matters.** Short links hide where they lead. Spam filters and careful readers don't trust them.

**How to fix it.** Open the short link, copy the full address from your browser and use that. In an email nobody sees how long it is.

## Link to a number instead of a name {#deliverability-ip-address-url}

> *This link points to the IP address 203.0.113.7 instead of a domain. Spam filters score links like this as spam.*

**What it means.** The link leads to a number such as 203.0.113.7 instead of a name such as www.example.com.

**Why it matters.** Honest websites have a name. Links to plain numbers are typical of harmful emails.

**How to fix it.** Use the address with the website's name. If you don't know it, ask your technical team.

## Many images and little text {#deliverability-low-text}

> *This email has images but only 40 characters of text (under 200). Some spam filters score image-heavy emails with little text, and readers who block images see almost nothing.*

**What it means.** Your email consists mostly of images and contains very little text.

**Why it matters.** Some spam filters distrust such emails, because junk mail hides its text in images. Readers with images switched off see almost nothing.

**How to fix it.** Write your message as normal text and use images to support it. If your text is part of an image, type it into the email as well.
