import { SdkError } from "@templatical/types";
import { isSafeHtmlUrl } from "@templatical/types";

/** Convert the serialized Lexical state stored by modern Unlayer text blocks. */
export function lexicalToHtml(
  state: unknown,
  onDroppedLink: (url: string) => void,
): string | null {
  try {
    const parsed = typeof state === "string" ? JSON.parse(state) : state;
    if (
      !record(parsed) ||
      !record(parsed.root) ||
      !Array.isArray(parsed.root.children)
    )
      return null;
    const droppedUrls: string[] = [];
    const html = render(parsed.root, droppedUrls);
    droppedUrls.forEach(onDroppedLink);
    return html;
  } catch {
    return null;
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function escape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function render(node: unknown, droppedUrls: string[]): string {
  if (!record(node))
    throw new SdkError("Unreadable Lexical node", { code: "invalid_source" });
  if (node.type === "text") {
    if (typeof node.text !== "string")
      throw new SdkError("Unreadable Lexical text", { code: "invalid_source" });
    let html = escape(node.text);
    const format = typeof node.format === "number" ? node.format : 0;
    for (const [bit, tag] of [
      [1, "strong"],
      [2, "em"],
      [4, "s"],
      [8, "u"],
      [16, "code"],
      [32, "sub"],
      [64, "sup"],
    ] as const) {
      if (format & bit) html = `<${tag}>${html}</${tag}>`;
    }
    return html;
  }
  if (node.type === "linebreak") return "<br>";
  if (!Array.isArray(node.children))
    throw new SdkError("Unreadable Lexical children", {
      code: "invalid_source",
    });
  const children = node.children
    .map((child) => render(child, droppedUrls))
    .join("");
  switch (node.type) {
    case "paragraph":
      return `<p>${children}</p>`;
    case "heading": {
      const tag =
        typeof node.tag === "string" && /^h[1-6]$/.test(node.tag)
          ? node.tag
          : "h2";
      return `<${tag}>${children}</${tag}>`;
    }
    case "list": {
      const tag = node.tag === "ol" || node.listType === "number" ? "ol" : "ul";
      const start =
        tag === "ol" && Number.isSafeInteger(node.start) && node.start !== 1
          ? ` start="${node.start}"`
          : "";
      return `<${tag}${start}>${children}</${tag}>`;
    }
    case "listitem":
      return `<li>${children}</li>`;
    case "link":
      if (typeof node.url !== "string") return children;
      if (!isSafeHtmlUrl(node.url, "href")) {
        droppedUrls.push(node.url);
        return children;
      }
      return `<a href="${escape(node.url)}">${children}</a>`;
    default:
      return children;
  }
}
