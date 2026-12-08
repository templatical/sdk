// An MCP endpoint at POST /mcp over Streamable HTTP. It binds 127.0.0.1 and
// accepts only localhost Host and Origin headers, so a web page in the user's
// browser cannot reach it. Before exposing it on a network, put your own auth
// in front of it: every tool reads and writes every template in the store.
import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import {
  localhostHostValidation,
  localhostOriginValidation,
  toNodeHandler,
} from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { createTemplaticalMcpServer } from "./tools.ts";

const port = Number(process.env.PORT ?? 3333);
const token = process.env.TEMPLATICAL_MCP_TOKEN;

// A fresh server per request: the handler keeps no MCP session state. The
// per-template write queue in tools.ts is module state, so it holds within this
// process only; see store.ts for what several processes need.
const mcp = toNodeHandler(createMcpHandler(createTemplaticalMcpServer));

function hasBearer(header: string | undefined, expected: string): boolean {
  const given = Buffer.from(header ?? "");
  const wanted = Buffer.from(`Bearer ${expected}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

const validateHost = localhostHostValidation();
const validateOrigin = localhostOriginValidation();

createServer(async (req, res) => {
  // The guards answer a rejected request with 403 themselves.
  if (!validateHost(req, res) || !validateOrigin(req, res)) return;

  // Split rather than `new URL()`, which throws on a target such as `//`.
  const pathname = (req.url ?? "/").split("?")[0];
  if (pathname !== "/mcp") {
    res.writeHead(pathname === "/" ? 200 : 404, { "content-type": "text/plain" });
    res.end(pathname === "/" ? "Templatical MCP server: POST /mcp\n" : "Not found\n");
    return;
  }

  if (token && !hasBearer(req.headers.authorization, token)) {
    res.writeHead(401, { "content-type": "text/plain", "www-authenticate": "Bearer" });
    res.end("Unauthorized\n");
    return;
  }

  try {
    await mcp(req, res);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain" });
    res.end("Internal error\n");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Templatical MCP server on http://127.0.0.1:${port}/mcp`);
});
