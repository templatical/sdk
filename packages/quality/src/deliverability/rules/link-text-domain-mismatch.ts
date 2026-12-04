import type { Rule, RuleHit, RuleMeta } from "../../types";
import { walkUrls } from "../../url-walker";
import { isSameSite, normalizedHost, parseHttpUrl } from "../same-site";

export const meta: RuleMeta = {
  id: "deliverability.link-text-domain-mismatch",
  reference: "https://docs.rspamd.com/modules/phishing/",
  severity: "warning",
};

const DOMAIN_LABEL =
  /^(?:https?:\/\/)?(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(?:\p{L}{2,}|xn--[a-z0-9-]+)(?::\d+)?(?:[/?#][^\s]*)?$/iu;

/**
 * File extensions that are not public TLDs. A whole-label hostname is a
 * phishing signal; `Node.js` and `report.pdf` are a product or file name.
 * Real TLDs such as `.net` stay in scope. A missed flag is preferable to a
 * false phishing warning.
 */
const NON_DOMAIN_EXTENSIONS = new Set([
  "avi",
  "bmp",
  "css",
  "csv",
  "doc",
  "docx",
  "eot",
  "gif",
  "htm",
  "html",
  "ico",
  "jpeg",
  "jpg",
  "js",
  "json",
  "jsx",
  "mp3",
  "mp4",
  "otf",
  "pdf",
  "php",
  "png",
  "ppt",
  "pptx",
  "svg",
  "tif",
  "tiff",
  "toml",
  "ts",
  "tsx",
  "ttf",
  "txt",
  "vue",
  "wasm",
  "wav",
  "webm",
  "webp",
  "woff",
  "woff2",
  "xls",
  "xlsx",
  "xml",
  "yaml",
  "yml",
]);

/** The label's top-level domain; called only once `DOMAIN_LABEL` matched. */
function hostnameTld(text: string): string {
  const host = text
    .replace(/^https?:\/\//i, "")
    .split(/[/?#]/, 1)[0]
    .replace(/:\d+$/, "");
  return host.slice(host.lastIndexOf(".") + 1).toLowerCase();
}

function labelUrl(label: string | undefined): URL | null {
  if (!label) return null;
  let text = label.trim();
  if (text.startsWith("<") && text.endsWith(">")) text = text.slice(1, -1);
  text = text.replace(/[.,;:!?)]+$/, "");
  if (!DOMAIN_LABEL.test(text)) return null;
  if (NON_DOMAIN_EXTENSIONS.has(hostnameTld(text))) return null;
  return parseHttpUrl(/^https?:\/\//i.test(text) ? text : `http://${text}`);
}

export const linkTextDomainMismatch: Rule = {
  meta,
  template(content): RuleHit[] {
    const hits: RuleHit[] = [];
    for (const occ of walkUrls(content)) {
      if (
        occ.source !== "anchor" &&
        occ.source !== "button" &&
        occ.source !== "menu-item"
      )
        continue;
      const textUrl = labelUrl(occ.label);
      const linkUrl = parseHttpUrl(occ.url);
      if (!textUrl || !linkUrl) continue;
      const textHost = normalizedHost(textUrl);
      const linkHost = normalizedHost(linkUrl);
      if (!isSameSite(textHost, linkHost)) {
        hits.push({ blockId: occ.blockId, params: { textHost, linkHost } });
      }
    }
    return hits;
  },
};
