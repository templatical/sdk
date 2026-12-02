import type { Rule, RuleHit, RuleMeta } from "../../types";
import { walkUrls } from "../../url-walker";

export const meta: RuleMeta = {
  id: "link.malformed-mailto",
  reference:
    "https://docs.templatical.com/quality/links/rule-catalog#malformed-uris",
  severity: "warning",
};

/**
 * A brace-delimited recipient (`{ email }`, `{{ email }}`) is a merge tag
 * the sending system fills in.
 */
const MERGE_TAG_RECIPIENT = /^\{+[^{}]+\}+$/;

/**
 * Split address delimiters outside quoted local parts and outside braces: a
 * merge tag such as `{{ email | default: 'a@b.com', x: 1 }}` holds commas
 * that don't separate recipients.
 */
function splitUnquoted(value: string, delimiter: string): string[] | null {
  const parts: string[] = [];
  let start = 0;
  let quoted = false;
  let braces = 0;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (quoted && char === "\\") {
      i++;
      continue;
    }
    if (char === '"') quoted = !quoted;
    else if (!quoted && char === "{") braces++;
    else if (!quoted && char === "}" && braces > 0) braces--;
    if (char === delimiter && !quoted && braces === 0) {
      parts.push(value.slice(start, i));
      start = i + 1;
    }
  }
  if (quoted) return null;
  parts.push(value.slice(start));
  return parts;
}

/**
 * Pragmatic RFC-5321-ish sanity check, not a full validator. Splits on `?`,
 * percent-decodes the recipient list, and requires each address to contain
 * exactly one unquoted `@` with a non-empty local part and a domain that
 * includes at least one dot. A broken escape is malformed.
 *
 * Multi-recipient `mailto:a@x.com,b@y.com` is accepted (commas pass through;
 * each recipient is validated individually).
 */
function isMalformedMailto(url: string): boolean {
  const trimmed = url.trim();
  if (!/^mailto:/i.test(trimmed)) return false;
  const value = trimmed.slice("mailto:".length);
  const [rawRecipients] = value.split("?", 2);
  let recipients: string;
  try {
    recipients = decodeURIComponent(rawRecipients);
  } catch {
    return true;
  }
  if (recipients.trim() === "") return true;

  const list = splitUnquoted(recipients, ",");
  if (!list) return true;
  for (const recipient of list) {
    const trimmedRecipient = recipient.trim();
    if (trimmedRecipient === "") return true;
    if (MERGE_TAG_RECIPIENT.test(trimmedRecipient)) continue;
    const at = splitUnquoted(trimmedRecipient, "@");
    if (!at || at.length !== 2) return true;
    const [local, domain] = at;
    if (local === "" || domain === "") return true;
    if (!domain.includes(".")) return true;
  }
  return false;
}

export const malformedMailto: Rule = {
  meta,
  template(content): RuleHit[] {
    const hits: RuleHit[] = [];
    for (const occ of walkUrls(content)) {
      if (isMalformedMailto(occ.url)) {
        hits.push({ blockId: occ.blockId });
      }
    }
    return hits;
  },
};
