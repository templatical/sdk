const ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

// Rejection-sample upper bound. `256 % 62 = 8`, so bytes in [248, 256)
// would map to indices 0..7 more often than to 8..61 if we just took
// `bytes[i] % 62` directly. Discarding them and resampling restores a
// uniform distribution over the alphabet.
const REJECTION_BOUND = 248;

function generateId(size = 10) {
  let id = "";
  while (id.length < size) {
    // Draw a fresh batch each iteration. In practice ~3% of bytes are
    // rejected, so a single batch of `size` covers `size` characters
    // with overwhelming probability and the loop runs once.
    const bytes = crypto.getRandomValues(new Uint8Array(size));
    for (let i = 0; i < bytes.length && id.length < size; i++) {
      if (bytes[i] < REJECTION_BOUND) {
        id += ALPHABET[bytes[i] % 62];
      }
    }
  }
  return id;
}

const MAX_BODY_SIZE = 512 * 1024;
const TTL_SECONDS = 30 * 24 * 60 * 60;

/**
 * The request body as text, or null once it passes `limit` bytes. Counted
 * while reading: a request may omit Content-Length, or understate it.
 */
async function readBodyWithin(request, limit) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // POST /api/shares — create a share
    if (url.pathname === "/api/shares" && request.method === "POST") {
      // The header is an early rejection only; the read below enforces it.
      const contentLength = Number(request.headers.get("content-length"));
      if (contentLength > MAX_BODY_SIZE) {
        return Response.json({ error: "Payload too large" }, { status: 413 });
      }

      const text = await readBodyWithin(request, MAX_BODY_SIZE);
      if (text === null) {
        return Response.json({ error: "Payload too large" }, { status: 413 });
      }

      let body;
      try {
        body = JSON.parse(text);
      } catch {
        return Response.json({ error: "Invalid JSON" }, { status: 400 });
      }

      const content = body?.content;
      if (
        !content ||
        typeof content !== "object" ||
        !Array.isArray(content.blocks) ||
        typeof content.settings !== "object"
      ) {
        return Response.json(
          {
            error:
              "Invalid content: must have blocks array and settings object",
          },
          { status: 400 },
        );
      }

      const sceneId =
        typeof body.sceneId === "string" &&
        /^[a-z0-9-]{1,64}$/.test(body.sceneId)
          ? body.sceneId
          : undefined;

      const createdAt = new Date().toISOString();

      let id = "";
      for (let attempt = 0; attempt < 3; attempt++) {
        id = generateId();
        const existing = await env.SHARES_KV.get(`share:${id}`);
        if (!existing) break;
        if (attempt === 2) {
          return Response.json(
            { error: "Failed to generate unique ID" },
            { status: 500 },
          );
        }
      }

      await env.SHARES_KV.put(
        `share:${id}`,
        JSON.stringify({ content, sceneId, createdAt }),
        { expirationTtl: TTL_SECONDS },
      );

      const origin = url.origin;
      const shareUrl = `${origin}/?s=${id}`;

      return Response.json({ id, url: shareUrl }, { status: 201 });
    }

    // GET /api/shares/:id — fetch a share
    const shareMatch = url.pathname.match(/^\/api\/shares\/([^/]+)$/);
    if (shareMatch && request.method === "GET") {
      const id = shareMatch[1];

      if (!id || !/^[a-zA-Z0-9]{1,20}$/.test(id)) {
        return Response.json({ error: "Invalid share ID" }, { status: 400 });
      }

      const value = await env.SHARES_KV.get(`share:${id}`);
      if (!value) {
        return Response.json({ error: "Share not found" }, { status: 404 });
      }

      const data = JSON.parse(value);

      return Response.json({
        id,
        content: data.content,
        sceneId: data.sceneId,
        createdAt: data.createdAt,
      });
    }

    // Everything else — static assets. With no top-level 404.html, Pages
    // serves index.html for any path without a file, which is the SPA
    // fallback for /scenes/:id. Never rewrite to /index.html here: Pages
    // answers that path with a 308 to /, and the browser redirects forever.
    return env.ASSETS.fetch(request);
  },
};
