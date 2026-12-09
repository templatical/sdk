// Cloudflare Pages advanced-mode worker for docs.templatical.com.
//
// Every page has a raw-markdown twin beside it: append `.md` to its URL, or
// `index.md` when the URL ends in `/` (copyMarkdownSources writes them). This
// worker adds two things on top of the static files:
// - a request whose Accept header asks for text/markdown at least as much as
//   for text/html gets that twin instead of the HTML page;
// - a rendered page carries a `Link` header naming its twin, and the home
//   page also names /llms.txt, for agents that read headers before bodies.
// Everything else goes to the asset server unchanged.

const MARKDOWN = "text/markdown";
const HTML = "text/html";

/** The q-value the Accept header gives `type`, from its most specific match. */
function qualityOf(accept, type) {
  const [major] = type.split("/");
  let best = { specificity: -1, q: 0 };
  for (const part of accept.split(",")) {
    const [rawRange, ...params] = part.split(";");
    const range = rawRange.trim().toLowerCase();
    let specificity;
    if (range === type) specificity = 2;
    else if (range === `${major}/*`) specificity = 1;
    else if (range === "*/*") specificity = 0;
    else continue;
    let q = 1;
    for (const param of params) {
      const [key, value] = param.trim().toLowerCase().split("=");
      if (key === "q") q = Number.parseFloat(value);
    }
    if (Number.isNaN(q)) q = 0;
    if (specificity > best.specificity) best = { specificity, q };
  }
  return best.q;
}

/**
 * Whether to answer with markdown. It must be named outright (a browser's
 * `*\/*` never selects it) and rank no lower than HTML.
 */
export function prefersMarkdown(accept) {
  if (!accept) return false;
  const named = accept
    .split(",")
    .some((part) => part.split(";")[0].trim().toLowerCase() === MARKDOWN);
  if (!named) return false;
  const markdown = qualityOf(accept, MARKDOWN);
  return markdown > 0 && markdown >= qualityOf(accept, HTML);
}

/** The twin of a page path, or null for a path that names a file. */
export function twinPathOf(pathname) {
  if (pathname.endsWith("/")) return `${pathname}index.md`;
  const lastSegment = pathname.slice(pathname.lastIndexOf("/") + 1);
  if (lastSegment.includes(".")) return null;
  return `${pathname}.md`;
}

function withHeaders(response, edit) {
  const copy = new Response(response.body, response);
  edit(copy.headers);
  return copy;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const twin =
      request.method === "GET" || request.method === "HEAD"
        ? twinPathOf(url.pathname)
        : null;
    if (twin === null) return env.ASSETS.fetch(request);

    if (prefersMarkdown(request.headers.get("accept"))) {
      const markdown = await env.ASSETS.fetch(
        new Request(new URL(twin, url), request),
      );
      // A 304 answers a conditional request against the twin's own ETag.
      if (markdown.status === 200 || markdown.status === 304) {
        return withHeaders(markdown, (headers) => {
          headers.append("Vary", "Accept");
          headers.set(
            "Link",
            `<${url.pathname}>; rel="alternate"; type="${HTML}"`,
          );
        });
      }
    }

    const response = await env.ASSETS.fetch(request);
    return withHeaders(response, (headers) => {
      headers.append("Vary", "Accept");
      const isPage =
        response.status === 200 &&
        (headers.get("content-type") ?? "").startsWith(HTML);
      if (!isPage) return;
      headers.append("Link", `<${twin}>; rel="alternate"; type="${MARKDOWN}"`);
      if (url.pathname === "/") {
        headers.append(
          "Link",
          '</llms.txt>; rel="describedby"; type="text/plain"',
        );
      }
    });
  },
};
