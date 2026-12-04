import DOMPurify from "dompurify";
import {
  SAFE_LINK_SCHEMES,
  HTML_URL_ATTRIBUTES,
  HTML_FORBIDDEN_ATTRIBUTES,
  isSafeHtmlUrl,
} from "@templatical/types";

const URL_ATTRIBUTES = new Set<string>(HTML_URL_ATTRIBUTES);
const FORBID_ATTRIBUTES = [...HTML_FORBIDDEN_ATTRIBUTES];

// DOMPurify applies this to URL-bearing attributes beyond our explicit hook.
// Build the scheme portion from the shared policy. The suffix accepts relative
// URLs and fragments, as DOMPurify's default URI expression does.
const ALLOWED_URI_REGEXP = new RegExp(
  `^(?:(?:${SAFE_LINK_SCHEMES.join("|")}):|[^a-z]|[a-z+.\\-]+(?:[^a-z+.\\-:]|$))`,
  "i",
);

const FORBID_TAGS = [
  "style",
  "form",
  "iframe",
  "object",
  "embed",
  "link",
  "meta",
  "base",
  "noscript",
  "template",
  "script",
];

const HTML_CONFIG = {
  FORBID_TAGS,
  ADD_FORBID_CONTENTS: FORBID_TAGS,
  FORBID_ATTR: FORBID_ATTRIBUTES,
  ALLOWED_URI_REGEXP,
  ADD_ATTR: ["target"],
  CANVAS_LINKS: true,
};

const STORAGE_HTML_CONFIG = { ...HTML_CONFIG, CANVAS_LINKS: false };

const SVG_CONFIG = {
  USE_PROFILES: { svg: true, svgFilters: true },
  FORBID_TAGS: [
    "style",
    "script",
    "foreignObject",
    "animate",
    "set",
    "animateMotion",
    "animateTransform",
  ],
  ADD_FORBID_CONTENTS: [
    "style",
    "script",
    "foreignObject",
    "animate",
    "set",
    "animateMotion",
    "animateTransform",
  ],
  FORBID_ATTR: FORBID_ATTRIBUTES,
  ALLOWED_URI_REGEXP,
};

// A host importing DOMPurify may set persistent config on its shared instance.
// Use a separate instance so per-call policies and hooks remain ours.
const purifier = typeof window === "undefined" ? DOMPurify : DOMPurify(window);

if (purifier.isSupported) {
  purifier.addHook("uponSanitizeAttribute", (node, data) => {
    const name = data.attrName.toLowerCase();
    if (name === "contenteditable") {
      if (node.getAttribute(data.attrName) === "false") {
        data.forceKeepAttr = true;
      } else {
        data.keepAttr = false;
      }
    } else if (name.startsWith("on") || name === "srcdoc") {
      data.keepAttr = false;
    } else if (
      URL_ATTRIBUTES.has(name) &&
      !isSafeHtmlUrl(data.attrValue, name)
    ) {
      data.keepAttr = false;
    }
  });
  purifier.addHook("afterSanitizeAttributes", (node, _data, config) => {
    if (!(config as typeof HTML_CONFIG).CANVAS_LINKS) return;
    if (
      node.namespaceURI !== "http://www.w3.org/1999/xhtml" ||
      node.nodeName.toLowerCase() !== "a"
    )
      return;
    if (node.getAttribute("target")?.toLowerCase() !== "_blank") return;

    const tokens = (node.getAttribute("rel") ?? "")
      .split(/\s+/)
      .filter((token) => token && token.toLowerCase() !== "opener");
    if (!tokens.some((token) => token.toLowerCase() === "noopener")) {
      tokens.push("noopener");
    }
    node.setAttribute("rel", tokens.join(" "));
  });
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Sanitize a rich-text fragment before inserting it into a live canvas. */
export function sanitizeHtml(html: string): string {
  if (!DOMPurify.isSupported || !purifier.isSupported)
    return escapeHtmlText(html);
  return purifier.sanitize(html, HTML_CONFIG);
}

/**
 * Sanitize HTML that is written back into the template (translations, AI
 * Rewrite's Replace). It keeps authored link attributes as they are: the
 * canvas's `rel` rewrite is for display only.
 */
export function sanitizeHtmlForStorage(html: string): string {
  if (!DOMPurify.isSupported || !purifier.isSupported)
    return escapeHtmlText(html);
  return purifier.sanitize(html, STORAGE_HTML_CONFIG);
}

/** Sanitize an integrator-supplied inline SVG icon. */
export function sanitizeSvg(svg: string): string {
  if (!DOMPurify.isSupported || !purifier.isSupported)
    return escapeHtmlText(svg);
  return purifier.sanitize(svg, SVG_CONFIG);
}
