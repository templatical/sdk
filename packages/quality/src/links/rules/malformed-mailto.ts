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
 * Pragmatic RFC-5321-ish sanity check, not a full validator. Splits on `?`,
 * percent-decodes the recipient list, and requires each address to contain
 * exactly one `@` with a non-empty local part and a domain that includes at
 * least one dot. A broken escape is malformed.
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

  const list = recipients.split(",").map((recipient) => recipient.trim());
  for (const recipient of list) {
    if (recipient === "") return true;
    if (MERGE_TAG_RECIPIENT.test(recipient)) continue;
    const at = recipient.split("@");
    if (at.length !== 2) return true;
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
