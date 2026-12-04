import type { Rule, RuleHit, RuleMeta } from "../../types";
import { walkUrls } from "../../url-walker";
import { normalizedHost, parseHttpUrl } from "../same-site";

export const meta: RuleMeta = {
  id: "deliverability.url-shortener",
  reference: "https://docs.rspamd.com/modules/phishing/",
  severity: "warning",
};

/** Same host shape `normalizedHost` produces, so option casing and `www.` match. */
function normalizedShortenerHost(entry: string): string {
  return entry
    .trim()
    .toLowerCase()
    .replace(/^www\./, "");
}

export const urlShortener: Rule = {
  meta,
  template(content, opts): RuleHit[] {
    const hits: RuleHit[] = [];
    for (const occ of walkUrls(content)) {
      const url = parseHttpUrl(occ.url);
      if (!url) continue;
      const host = normalizedHost(url);
      if (
        opts.deliverability.shortenerHosts.some((entry) => {
          const shortener = normalizedShortenerHost(entry);
          return (
            shortener !== "" &&
            (host === shortener || host.endsWith(`.${shortener}`))
          );
        })
      ) {
        hits.push({ blockId: occ.blockId, params: { host } });
      }
    }
    return hits;
  },
};
