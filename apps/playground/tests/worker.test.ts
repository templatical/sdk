import { beforeAll, describe, expect, it } from "vitest";

interface PagesAssets {
  fetch(request: Request): Promise<Response>;
}

interface PagesWorker {
  fetch(request: Request, env: { ASSETS: PagesAssets }): Promise<Response>;
}

/**
 * The asset server as Cloudflare Pages behaves for this site: an explicit
 * /index.html is a 308 to /, and with no top-level 404.html any path without
 * a file gets the app shell, which is the SPA fallback for /scenes/<id>.
 */
function pagesAssets() {
  const requested: string[] = [];
  const assets: PagesAssets = {
    async fetch(request) {
      const { pathname } = new URL(request.url);
      requested.push(pathname);
      if (pathname === "/index.html") {
        return new Response(null, { status: 308, headers: { location: "/" } });
      }
      if (pathname.endsWith(".md")) {
        return new Response("# scene", {
          headers: { "content-type": "text/markdown; charset=utf-8" },
        });
      }
      return new Response("<!doctype html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    },
  };
  return { assets, requested };
}

let worker: PagesWorker;

beforeAll(async () => {
  // Plain JS deployed as-is, so it has no declarations to import statically.
  const url = new URL("../public/_worker.js", import.meta.url).href;
  worker = (await import(/* @vite-ignore */ url)).default;
});

function get(path: string, assets: PagesAssets): Promise<Response> {
  return worker.fetch(new Request(`https://playground.pages.dev${path}`), {
    ASSETS: assets,
  });
}

describe("playground Pages worker", () => {
  it.each(["/", "/scenes/minimum", "/scenes/does-not-exist"])(
    "serves the app for %s without a redirect",
    async (path) => {
      const { assets } = pagesAssets();
      const response = await get(path, assets);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(
        "text/html; charset=utf-8",
      );
    },
  );

  it("hands page requests to Pages at their own path", async () => {
    const { assets, requested } = pagesAssets();
    await get("/scenes/minimum?shadowDom=0", assets);
    expect(requested).toEqual(["/scenes/minimum"]);
  });

  it("serves a scene's markdown twin as-is", async () => {
    const { assets, requested } = pagesAssets();
    const response = await get("/scenes/minimum.md", assets);
    expect(response.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(requested).toEqual(["/scenes/minimum.md"]);
  });
});

describe("POST /api/shares body limit", () => {
  function kv() {
    const puts: string[] = [];
    return {
      puts,
      store: {
        get: async () => null,
        put: async (key: string) => {
          puts.push(key);
        },
      },
    };
  }

  /** A body streamed without Content-Length, as chunked uploads arrive. */
  function streamed(text: string): Request {
    const bytes = new TextEncoder().encode(text);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 64 * 1024) {
          controller.enqueue(bytes.slice(i, i + 64 * 1024));
        }
        controller.close();
      },
    });
    return new Request("https://playground.pages.dev/api/shares", {
      method: "POST",
      body,
      headers: { "content-type": "application/json" },
      duplex: "half",
    } as RequestInit);
  }

  function share(padding: number): string {
    return JSON.stringify({
      content: {
        blocks: [{ id: "p1", type: "paragraph", content: "x".repeat(padding) }],
        settings: {},
      },
      sceneId: "minimum",
    });
  }

  async function post(request: Request, shares: ReturnType<typeof kv>) {
    const { assets } = pagesAssets();
    return (
      worker as unknown as {
        fetch(
          request: Request,
          env: { ASSETS: PagesAssets; SHARES_KV: unknown },
        ): Promise<Response>;
      }
    ).fetch(request, { ASSETS: assets, SHARES_KV: shares.store });
  }

  it("rejects a body over 512 KiB that carries no Content-Length", async () => {
    const shares = kv();
    const request = streamed(share(1024 * 1024));
    expect(request.headers.get("content-length")).toBe(null);

    const response = await post(request, shares);

    expect(response.status).toBe(413);
    expect(shares.puts).toEqual([]);
  });

  it("stores a body within the limit", async () => {
    const shares = kv();

    const response = await post(streamed(share(1024)), shares);

    expect(response.status).toBe(201);
    expect(shares.puts).toHaveLength(1);
  });
});
