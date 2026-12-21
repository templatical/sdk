import { beforeAll, describe, expect, it } from "vitest";

interface PagesAssets {
  fetch(request: Request): Promise<Response>;
}

interface DocsWorker {
  default: {
    fetch(request: Request, env: { ASSETS: PagesAssets }): Promise<Response>;
  };
  prefersMarkdown(accept: string | null): boolean;
  twinPathOf(pathname: string): string | null;
}

const HTML = "text/html; charset=utf-8";
const MARKDOWN = "text/markdown; charset=utf-8";

/**
 * The asset server as Pages serves the built docs: clean page URLs, a twin
 * beside each page, a 301 from `_redirects`, and 404.html for anything else.
 */
function docsAssets() {
  const requested: string[] = [];
  const files: Record<string, [string, string]> = {
    "/": [HTML, "<!doctype html>home"],
    "/index.md": [MARKDOWN, "# Home"],
    "/guide/theming": [HTML, "<!doctype html>theming"],
    "/guide/theming.md": [MARKDOWN, "# Theming"],
    "/backend/": [HTML, "<!doctype html>backend"],
    "/backend/index.md": [MARKDOWN, "# Backend"],
    "/de/guide/theming": [HTML, "<!doctype html>de"],
    "/de/guide/theming.md": [MARKDOWN, "# Theming (de)"],
    "/llms.txt": ["text/plain; charset=utf-8", "# Templatical"],
  };
  const assets: PagesAssets = {
    async fetch(request) {
      const { pathname } = new URL(request.url);
      requested.push(`${request.method} ${pathname}`);
      if (pathname === "/cloud/ai") {
        return new Response(null, {
          status: 301,
          headers: { location: "/backend/ai" },
        });
      }
      const file = files[pathname];
      if (!file) {
        return new Response("<!doctype html>404", {
          status: 404,
          headers: { "content-type": HTML },
        });
      }
      const etag = `"${pathname}"`;
      if (request.headers.get("if-none-match") === etag) {
        return new Response(null, { status: 304, headers: { etag } });
      }
      return new Response(request.method === "HEAD" ? null : file[1], {
        headers: { "content-type": file[0], etag },
      });
    },
  };
  return { assets, requested };
}

let worker: DocsWorker;

beforeAll(async () => {
  // Plain JS deployed as-is, so it has no declarations to import statically.
  const url = new URL("../public/_worker.js", import.meta.url).href;
  worker = await import(/* @vite-ignore */ url);
});

function get(
  path: string,
  accept: string | null,
  assets: PagesAssets,
  method = "GET",
) {
  const headers = accept === null ? undefined : { accept };
  return worker.default.fetch(
    new Request(`https://docs.templatical.com${path}`, { method, headers }),
    { ASSETS: assets },
  );
}

const BROWSER =
  "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";
const AGENT = "text/markdown, text/html;q=0.9, */*;q=0.8";

describe("docs worker: markdown negotiation", () => {
  it.each([
    ["/guide/theming", "# Theming"],
    ["/backend/", "# Backend"],
    ["/", "# Home"],
    ["/de/guide/theming", "# Theming (de)"],
  ])(
    "answers %s with its twin when markdown is preferred",
    async (path, body) => {
      const { assets } = docsAssets();
      const response = await get(path, AGENT, assets);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(MARKDOWN);
      expect(response.headers.get("vary")).toBe("Accept");
      expect(response.headers.get("link")).toBe(
        `<${path}>; rel="alternate"; type="text/html"`,
      );
      expect(await response.text()).toBe(body);
    },
  );

  it("serves HTML to a browser and names the twin in a Link header", async () => {
    const { assets, requested } = docsAssets();
    const response = await get("/guide/theming", BROWSER, assets);
    expect(response.headers.get("content-type")).toBe(HTML);
    expect(response.headers.get("vary")).toBe("Accept");
    expect(response.headers.get("link")).toBe(
      '</guide/theming.md>; rel="alternate"; type="text/markdown"',
    );
    expect(requested).toEqual(["GET /guide/theming"]);
  });

  it("names llms.txt on the home page only", async () => {
    const { assets } = docsAssets();
    const home = await get("/", BROWSER, assets);
    expect(home.headers.get("link")).toBe(
      '</index.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"; type="text/plain"',
    );
    const page = await get("/backend/", BROWSER, assets);
    expect(page.headers.get("link")).toBe(
      '</backend/index.md>; rel="alternate"; type="text/markdown"',
    );
  });

  it("serves HTML when there is no Accept header", async () => {
    const { assets } = docsAssets();
    const response = await get("/guide/theming", null, assets);
    expect(response.headers.get("content-type")).toBe(HTML);
  });

  it("falls back to the normal response when a page has no twin", async () => {
    const { assets, requested } = docsAssets();
    const response = await get("/no-such-page", AGENT, assets);
    expect(response.status).toBe(404);
    expect(response.headers.get("link")).toBe(null);
    expect(requested).toEqual(["GET /no-such-page.md", "GET /no-such-page"]);
  });

  it("leaves a redirect from _redirects as it is", async () => {
    const { assets } = docsAssets();
    for (const accept of [AGENT, BROWSER]) {
      const response = await get("/cloud/ai", accept, assets);
      expect(response.status).toBe(301);
      expect(response.headers.get("location")).toBe("/backend/ai");
      expect(response.headers.get("link")).toBe(null);
    }
  });

  it("passes files with an extension through untouched", async () => {
    const { assets, requested } = docsAssets();
    const twin = await get("/guide/theming.md", AGENT, assets);
    expect(twin.headers.get("content-type")).toBe(MARKDOWN);
    expect(twin.headers.get("vary")).toBe(null);
    const index = await get("/llms.txt", AGENT, assets);
    expect(index.headers.get("vary")).toBe(null);
    expect(requested).toEqual(["GET /guide/theming.md", "GET /llms.txt"]);
  });

  it("revalidates a cached twin against the twin's own ETag", async () => {
    const { assets, requested } = docsAssets();
    const response = await worker.default.fetch(
      new Request("https://docs.templatical.com/guide/theming", {
        headers: { accept: AGENT, "if-none-match": '"/guide/theming.md"' },
      }),
      { ASSETS: assets },
    );
    expect(response.status).toBe(304);
    expect(response.headers.get("etag")).toBe('"/guide/theming.md"');
    expect(response.headers.get("vary")).toBe("Accept");
    expect(requested).toEqual(["GET /guide/theming.md"]);
  });

  it("negotiates HEAD like GET", async () => {
    const { assets, requested } = docsAssets();
    const response = await get("/guide/theming", AGENT, assets, "HEAD");
    expect(response.headers.get("content-type")).toBe(MARKDOWN);
    expect(requested).toEqual(["HEAD /guide/theming.md"]);
  });

  it("does not negotiate other methods", async () => {
    const { assets, requested } = docsAssets();
    const response = await get("/guide/theming", AGENT, assets, "POST");
    expect(response.headers.get("vary")).toBe(null);
    expect(requested).toEqual(["POST /guide/theming"]);
  });
});

describe("prefersMarkdown", () => {
  it.each([
    ["text/markdown", true],
    ["text/markdown, text/html", true],
    ["text/html, text/markdown", true],
    [AGENT, true],
    ["text/markdown;q=0.5, text/html", false],
    ["text/html;q=0.5, text/markdown;q=0.5", true],
    ["text/markdown;q=0", false],
    // The exact type's q wins over a later wildcard's, for both types.
    ["text/markdown;q=0.5, */*", false],
    ["text/markdown, */*;q=0.1", true],
    ["TEXT/MARKDOWN", true],
    // Whitespace before a parameter is allowed (RFC 9110 OWS).
    ["text/markdown ;q=1, text/html;q=0.5", true],
    ["text/markdown;q=0.5, text/html ;q=1", false],
    ["text/markdown;Q=0.5, text/html", false],
    [BROWSER, false],
    ["*/*", false],
    ["text/*", false],
    ["text/plain", false],
    ["", false],
    [null, false],
  ])("%s → %s", (accept, expected) => {
    expect(worker.prefersMarkdown(accept)).toBe(expected);
  });
});

describe("twinPathOf", () => {
  it.each([
    ["/", "/index.md"],
    ["/backend/", "/backend/index.md"],
    ["/guide/theming", "/guide/theming.md"],
    ["/de/guide/theming", "/de/guide/theming.md"],
    ["/guide/theming.md", null],
    ["/llms.txt", null],
    ["/assets/app.4f2a.js", null],
    ["/v1.2/page", "/v1.2/page.md"],
  ])("%s → %s", (path, expected) => {
    expect(worker.twinPathOf(path)).toBe(expected);
  });
});
