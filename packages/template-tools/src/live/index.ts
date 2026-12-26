// The local live-preview bridge.
//
// It serves live/index.html (which loads the REAL Templatical editor from the
// CDN), streams agent-driven template updates to the page over Server-Sent
// Events, and buffers the page's hand-edits so the caller can detect divergence
// (a user edit in the browser) before overwriting.
//
// This package's own `live` CLI command drives it today, over localhost HTTP.
// It stays side-effect free at import time and writes nothing to stdout so
// that a future stdio-based caller — an MCP server reserving stdout for
// JSON-RPC — can be added without auditing this module first: a stray write
// here would corrupt that protocol. Keep all human-facing output in the
// callers (cli/output.ts is the CLI's own single writer;
// tests/cli-output-discipline.test.ts enforces that no other module under
// src/ touches stdout).

import { createServer, type Server, type ServerResponse } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CUSTOM_BLOCK_LIQUID_RENDER_LIMIT,
  createDefaultTemplateContent,
  type TemplateContent,
} from "@templatical/types";
import {
  buildSpecimen,
  buildSpecimenTemplate,
  checkRecipe,
  runRecipe,
  validateCustomBlockDefinition,
  type CustomBlockWorkingFile,
} from "../custom-block";
import {
  fetchedSpecimenBlocks,
  type FetchedSpecimen,
} from "../custom-block/specimen";
import { validateTemplate } from "../validate";
import { readAtCurrentVersion } from "../current-version";

const here = dirname(fileURLToPath(import.meta.url));

// The CDN editor version the live harness loads. It is PINNED to this package's
// schema version: schema.json is generated from @templatical/types, and types +
// editor bump in lockstep (changesets fixed group), so the editor at this
// version has the same block model the schema describes.
//
// Kept in step automatically by scripts/sync-pins.mjs at release time.
// tests/cdn-pin.test.ts is the safety net that fails CI if it ever drifts.
// Typed `string`, not the literal, so the public API report stays the same
// across releases (sync-pins rewrites the value on every version bump).
export const EDITOR_VERSION: string = "0.67.8";

export const DEFAULT_PORT = 4747;
export const WORKING_DIR = ".templatical";
export const PID_FILE = join(WORKING_DIR, "live-server.pid");

// Resolved from this module rather than the cwd so it works identically from
// src/live/ (tests) and dist/live/ (published) — both sit two levels under the
// package root, where live/index.html ships.
const HARNESS_FILE = resolve(here, "../../live/index.html");

// --------------------------------------------------------------------------
// Pure helpers
// --------------------------------------------------------------------------

/** Order-insensitive structural equality for parsed-JSON template content. */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== "object" || typeof b !== "object") return false;
  const aArr = Array.isArray(a);
  if (aArr !== Array.isArray(b)) return false;
  if (aArr) {
    const aList = a as unknown[];
    const bList = b as unknown[];
    if (aList.length !== bList.length) return false;
    for (let i = 0; i < aList.length; i++) {
      if (!deepEqual(aList[i], bList[i])) return false;
    }
    return true;
  }
  const aObj = a as Record<string, unknown>;
  const bObj = b as Record<string, unknown>;
  const ak = Object.keys(aObj);
  const bk = Object.keys(bObj);
  if (ak.length !== bk.length) return false;
  for (const k of ak) {
    if (!Object.prototype.hasOwnProperty.call(bObj, k)) return false;
    if (!deepEqual(aObj[k], bObj[k])) return false;
  }
  return true;
}

/** Read + parse the working file, or return null when it is absent/unparseable. */
export function readWorkingFile(path: string): unknown {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

/** List the working templates in a project's `.templatical/` folder, by name. */
export function listWorkingFiles(cwd: string): string[] {
  const dir = resolve(cwd, WORKING_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort();
}

async function readJsonBody(req: NodeJS.ReadableStream): Promise<
  | {
      content?: unknown;
      baseline?: boolean;
      blockId?: string;
      parentBlockId?: unknown;
      blockType?: unknown;
      label?: unknown;
      text?: string;
      consumeAnnotations?: boolean;
      fieldValues?: unknown;
    }
  | undefined
> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : undefined;
}

/**
 * Open a URL in the user's default browser — best-effort and cross-platform.
 * A silent no-op where there's no browser (headless / CI / sandbox); callers
 * always surface the URL too, so nothing is lost when this does nothing.
 */
export function openBrowser(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
  const [cmd, cmdArgs]: [string, string[]] =
    process.platform === "darwin"
      ? ["open", [parsed.href]]
      : process.platform === "win32"
        ? ["rundll32.exe", ["url.dll,FileProtocolHandler", parsed.href]]
        : ["xdg-open", [parsed.href]];
  try {
    const child = spawn(cmd, cmdArgs, { stdio: "ignore", detached: true });
    child.on("error", () => {}); // no browser available — ignore
    child.unref();
  } catch {
    /* ignore — the URL is surfaced by the caller regardless */
  }
}

// --------------------------------------------------------------------------
// Pidfile helpers (used by this package's own `live` CLI command; a future
// stdio-based MCP server would own its process lifecycle directly and would
// not need them)
// --------------------------------------------------------------------------

export type LiveMode = "template" | "custom-block";

export interface PidfileInfo {
  pid: number;
  port: number;
  /** Absent in a pidfile from a template-only bridge; read as "template". */
  mode?: LiveMode;
  /** The absolute path the server is serving. */
  path?: string;
  /** Custom-block mode: the absolute --host template, when one was given. */
  host?: string;
  /** Custom-block mode with --fetch: the --values the recipe runs with. */
  fetch?: Record<string, unknown>;
}

/** How the data-source request for the fetched specimen state went. */
export type FetchSummary =
  { ok: true; unmapped: string[] } | { ok: false; error: string };

/** What a reload pushed, and why it pushed nothing when `ok` is false. */
export interface ReloadResult {
  ok: boolean;
  clients: number;
  consumed: boolean;
  mode: LiveMode;
  error?: string;
  /** With the `fetch` option: the request behind the fetched state. */
  fetch?: FetchSummary;
}

export function pidfilePath(cwd: string): string {
  return resolve(cwd, PID_FILE);
}

export function readPidfile(cwd: string): PidfileInfo | null {
  const p = pidfilePath(cwd);
  if (!existsSync(p)) return null;
  try {
    const info: unknown = JSON.parse(readFileSync(p, "utf8"));
    if (info === null || typeof info !== "object" || Array.isArray(info))
      return null;
    const value = info as Record<string, unknown>;
    if (
      !Number.isSafeInteger(value.pid) ||
      (value.pid as number) <= 0 ||
      !Number.isInteger(value.port) ||
      (value.port as number) < 1 ||
      (value.port as number) > 65535 ||
      (value.mode !== undefined &&
        value.mode !== "template" &&
        value.mode !== "custom-block") ||
      (value.path !== undefined && typeof value.path !== "string") ||
      (value.host !== undefined && typeof value.host !== "string") ||
      (value.fetch !== undefined &&
        (value.fetch === null ||
          typeof value.fetch !== "object" ||
          Array.isArray(value.fetch)))
    )
      return null;
    return value as unknown as PidfileInfo;
  } catch {
    return null;
  }
}

/**
 * How long `/identity` may take: longer than a custom-block Liquid render may
 * run, since a render in progress can delay the bridge's answer.
 */
export const IDENTITY_TIMEOUT_MS = CUSTOM_BLOCK_LIQUID_RENDER_LIMIT + 1000;

/**
 * `verified`: this workspace's live server answered with the pidfile's pid.
 * `mismatch`: something answered, but not as that server.
 * `no-answer`: nothing answered within IDENTITY_TIMEOUT_MS. A Liquid render's
 * limit is checked between template steps, so a busy bridge can land here and
 * a later try can succeed.
 */
export type LiveServerCheck = "verified" | "mismatch" | "no-answer";

export async function verifyLiveServer(
  cwd: string,
  info: PidfileInfo,
): Promise<LiveServerCheck> {
  let response: Response;
  try {
    // The bridge listens on 127.0.0.1 only; `localhost` can resolve to ::1 first.
    response = await fetch(`http://127.0.0.1:${info.port}/identity`, {
      signal: AbortSignal.timeout(IDENTITY_TIMEOUT_MS),
    });
  } catch {
    return "no-answer";
  }
  if (!response.ok) return "mismatch";
  try {
    const identity = (await response.json()) as {
      cwd?: unknown;
      pid?: unknown;
    };
    return identity.cwd === resolve(cwd) && identity.pid === info.pid
      ? "verified"
      : "mismatch";
  } catch (error) {
    // The timeout also covers reading the body; running out there is no answer.
    return error instanceof Error && error.name === "TimeoutError"
      ? "no-answer"
      : "mismatch";
  }
}

export interface SseClient {
  send: (event: string, payload: string) => void;
  close: () => void;
  end: () => void;
}

export function createSseClient(res: ServerResponse): SseClient {
  const pending = new Map<string, string>();
  let waiting = false;
  const drain = () => {
    waiting = false;
    for (const [event, payload] of pending) {
      pending.delete(event);
      if (!res.write(payload)) {
        waiting = true;
        break;
      }
    }
  };
  res.on("drain", drain);
  return {
    send(event, payload) {
      if (waiting) pending.set(event, payload);
      else if (!res.write(payload)) waiting = true;
    },
    close() {
      pending.clear();
      res.off("drain", drain);
    },
    end() {
      pending.clear();
      res.off("drain", drain);
      res.end();
    },
  };
}

export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * A note the user left in the browser, against a block or the template as a
 * whole. Delivered on GET /content - the call the agent already makes before
 * every change - so notes need no polling and no separate endpoint to drain.
 */
export interface Annotation {
  id: string;
  /** null for a note about the template rather than one block. */
  blockId: string | null;
  /** The next data-block-id above the target. null at the top level and for a template note. */
  parentBlockId: string | null;
  blockType: string | null;
  /** Snapshot of the block's text at save time, already truncated. */
  label: string;
  text: string;
  createdAt: number;
}

const NOTE_TEXT_MAX = 2000;
const NOTE_LABEL_MAX = 80;
const NOTE_BLOCK_TYPE_MAX = 40;
const NOTE_QUEUE_MAX = 40;

function readNoteText(value: unknown): { text: string } | { error: string } {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return { error: "An annotation needs non-empty `text`." };
  if (text.length > NOTE_TEXT_MAX) {
    return { error: "A note can be at most 2000 characters." };
  }
  return { text };
}

function readOptionalId(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function readBlockType(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim().slice(0, NOTE_BLOCK_TYPE_MAX);
}

function readLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, NOTE_LABEL_MAX);
}

function annotationIdFromPath(pathname: string): string | null {
  const prefix = "/annotations/";
  if (!pathname.startsWith(prefix)) return null;
  const raw = pathname.slice(prefix.length);
  if (!raw || raw.includes("/")) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

function loopbackNames(port: number): string[] {
  return [`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`];
}

function noteNotFound(res: ServerResponse): void {
  res.writeHead(404, { "content-type": "text/plain" });
  res.end("No note with that id.");
}

// --------------------------------------------------------------------------
// Bridge server
// --------------------------------------------------------------------------

export interface BridgeHandle {
  server: Server;
  port: number;
  url: string;
  /** The absolute path of the working file this bridge is serving. */
  workingPath: string;
  /** The page's latest state, for callers that drive the bridge in-process. */
  getEditorState: () => {
    divergent: boolean;
    content: unknown;
    annotations: Annotation[];
  };
  /** Re-read the working file and push it to every connected page. */
  reload: (options?: { consumeAnnotations?: boolean }) => ReloadResult;
  /** With the `fetch` option: the last data-source request's outcome. */
  lastFetch: () => FetchSummary | null;
  close: () => Promise<void>;
}

export interface StartBridgeOptions {
  cwd?: string;
  port?: number;
  file?: string;
  harnessFile?: string;
  /** Custom-block mode: serve this definition's specimen instead of a template. */
  customBlock?: string;
  /** Custom-block mode only: a template the specimen is appended to. */
  host?: string;
  /** Environment the data-source recipe resolves `${env:…}` from. Defaults to process.env. */
  env?: Record<string, string | undefined>;
  /**
   * Custom-block mode only: run the `dataSourcePreview` recipe and add a
   * "fetched" state, filled from the real endpoint, to the specimen. `values`
   * override the field defaults for the request (the id it fetches by). It
   * runs before the bridge starts listening and again on every `POST
   * /reload`; the in-process `reload()` reuses the last result.
   */
  fetch?: { values: Record<string, unknown> };
  onShutdown?: () => void;
}

/**
 * Start the bridge HTTP server. Pure server + in-memory sync state; callers own
 * process lifecycle. Resolves once listening.
 *
 * The returned handle exposes `getEditorState` and `reload` directly, so an
 * in-process caller (the MCP server) never has to make an HTTP request to its
 * own bridge — that is the whole reason live mode can work inside a sandboxed
 * agent. The equivalent HTTP endpoints stay for the skill's out-of-process CLI.
 */
export function startBridge({
  cwd = process.cwd(),
  port = 0,
  file = join(WORKING_DIR, "template.json"),
  harnessFile = HARNESS_FILE,
  customBlock,
  host,
  env = process.env,
  fetch: fetchOption,
  onShutdown,
}: StartBridgeOptions = {}): Promise<BridgeHandle> {
  const abs = (p: string) => (isAbsolute(p) ? p : resolve(cwd, p));
  const customBlockPath = customBlock ? abs(customBlock) : null;
  const hostPath = host ? abs(host) : null;
  const workingPath = customBlockPath ?? abs(file);

  // Sync state. `baseline` is the editor's NORMALIZED view of the caller's last
  // content (captured by the page right after it applies an update), so the
  // editor's own load-time normalization never reads as a user edit.
  // `editorCurrent` is the page's latest getContent(); `divergent` is true when
  // it structurally differs from `baseline` — i.e. the user hand-edited.
  const state: {
    baseline: unknown;
    editorCurrent: unknown;
    divergent: boolean;
    annotations: Annotation[];
  } = {
    baseline: null,
    editorCurrent: null,
    divergent: false,
    annotations: [],
  };
  let nextAnnotationNumber = 1;
  function mintAnnotationId(): string {
    const n = nextAnnotationNumber++;
    return `a${n}-${Date.now().toString(36)}`;
  }
  const clients = new Set<SseClient>();

  function broadcastTemplate(content: unknown): void {
    const payload = `event: template\ndata: ${JSON.stringify(content)}\n\n`;
    for (const client of clients) client.send("template", payload);
  }

  /** Why the bridge won't run this definition's recipe, or null when it will. */
  function recipeRefusal(def: CustomBlockWorkingFile): string | null {
    if (!def.dataSourcePreview) return "This block has no dataSourcePreview.";
    const errors = checkRecipe(def).filter((i) => i.severity === "error");
    return errors.length > 0
      ? `The dataSourcePreview recipe is refused: ${errors
          .map((i) => `${i.ruleId}: ${i.message}`)
          .join("; ")}`
      : null;
  }

  // The fetched state's last outcome, null until the first run.
  let fetched: (FetchedSpecimen & { unmapped?: string[] }) | null = null;

  async function refreshFetched(): Promise<void> {
    const data = readWorkingFile(customBlockPath as string);
    if (data === null || !validateCustomBlockDefinition(data).valid) {
      fetched = {
        ok: false,
        error: "The custom block definition is missing or invalid.",
      };
      return;
    }
    const def = data as CustomBlockWorkingFile;
    const recipe = def.dataSourcePreview;
    const refusal = recipeRefusal(def);
    if (!recipe || refusal !== null) {
      fetched = { ok: false, error: refusal ?? "" };
      return;
    }
    const values = {
      ...buildSpecimen(def)[0].fieldValues,
      ...fetchOption?.values,
    };
    const result = await runRecipe(recipe, values, { env });
    fetched = result.ok
      ? {
          ok: true,
          fieldValues: { ...values, ...result.values },
          unmapped: result.unmapped,
        }
      : { ok: false, error: result.error };
  }

  function lastFetch(): FetchSummary | null {
    if (!fetched) return null;
    return fetched.ok
      ? { ok: true, unmapped: fetched.unmapped ?? [] }
      : { ok: false, error: fetched.error };
  }

  type BlockView =
    | {
        ok: true;
        def: CustomBlockWorkingFile;
        payload: unknown;
        template: TemplateContent;
      }
    | { ok: false; error: string };

  // Read fresh on every request: the agent edits the file between reloads,
  // and the page must never be handed a definition that failed validation.
  function readBlockView(): BlockView {
    const data = readWorkingFile(customBlockPath as string);
    if (data === null || !validateCustomBlockDefinition(data).valid) {
      return {
        ok: false,
        error:
          "The custom block definition is missing or invalid. Run `templatical custom-block validate` on it.",
      };
    }
    let hostContent: TemplateContent | undefined;
    if (hostPath) {
      const stored = readWorkingFile(hostPath);
      const h = stored === null ? null : readAtCurrentVersion(stored).data;
      if (h === null || !validateTemplate(h).valid) {
        return {
          ok: false,
          error:
            "The --host template is missing or invalid. Run `templatical validate` on it.",
        };
      }
      hostContent = h as TemplateContent;
    }
    const def = data as CustomBlockWorkingFile;
    const { dataSourcePreview, ...definition } = def;
    // The fetched state leads the specimen: it is the realistic one.
    const base = hostContent ?? createDefaultTemplateContent();
    const lead =
      fetchOption && fetched ? fetchedSpecimenBlocks(def, fetched) : [];
    return {
      ok: true,
      def,
      payload: {
        definition,
        dataSource: dataSourcePreview
          ? { label: dataSourcePreview.label }
          : null,
      },
      template: buildSpecimenTemplate(def, {
        ...base,
        blocks: [...base.blocks, ...lead],
      }),
    };
  }

  function sendJson(res: ServerResponse, status: number, body: unknown): void {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  }

  function getEditorState(): {
    divergent: boolean;
    content: unknown;
    annotations: Annotation[];
  } {
    return {
      divergent: state.divergent,
      content: state.editorCurrent,
      annotations: state.annotations,
    };
  }

  function reload(options?: { consumeAnnotations?: boolean }): ReloadResult {
    // A failed read pushes nothing and leaves the page's state alone: the
    // page still shows what it showed, so its divergence and notes still hold.
    if (customBlockPath) {
      const view = readBlockView();
      if (!view.ok) {
        return {
          ok: false,
          clients: clients.size,
          consumed: false,
          mode: "custom-block",
          error: view.error,
        };
      }
      state.baseline = null;
      state.editorCurrent = null;
      state.divergent = false;
      const consumed = options?.consumeAnnotations === true;
      if (consumed) state.annotations = [];
      const payload = `event: custom-block\ndata: ${JSON.stringify({ block: view.payload, template: view.template })}\n\n`;
      for (const client of clients) client.send("custom-block", payload);
      const fetch = fetchOption ? lastFetch() : null;
      return {
        ok: true,
        clients: clients.size,
        consumed,
        mode: "custom-block",
        ...(fetch ? { fetch } : {}),
      };
    }

    // The freshly-written file is the new baseline, so any pending user edit is
    // superseded. Notes stay: a plain reload is an ordinary edit, and clearing
    // them here would drop a queue the agent has not applied. consumeAnnotations
    // clears only after the file was actually read — clearing first would drop
    // the notes and push nothing when the file is missing.
    const content = readWorkingFile(workingPath);
    if (content === null) {
      return {
        ok: false,
        clients: clients.size,
        consumed: false,
        mode: "template",
        error: `${workingPath} is missing or isn't valid JSON. Run \`templatical validate\` on it.`,
      };
    }
    state.baseline = null;
    state.editorCurrent = null;
    state.divergent = false;
    const consumed = options?.consumeAnnotations === true;
    if (consumed) state.annotations = [];
    broadcastTemplate(content);
    return { ok: true, clients: clients.size, consumed, mode: "template" };
  }

  // Every request waits for the first fetch, so a page never shows a sheet
  // without the fetched state. The fetch itself runs only once the port is
  // bound: a busy preferred port makes `startBridgePreferring` start a second
  // bridge, and a fetch before `listen` would send the recipe's request twice.
  let firstFetch: Promise<void> = Promise.resolve();

  const server = createServer(async (req, res) => {
    const method = req.method ?? "GET";

    try {
      await firstFetch;
      // Inside the try: a target such as `//[` throws, and an unhandled
      // rejection here would end the bridge process.
      const { pathname } = new URL(req.url ?? "/", "http://localhost");
      // Only this listener's own loopback names are served: a DNS-rebound
      // hostname would otherwise let any web page read the bridge as same-origin.
      const addr = server.address();
      const listening =
        typeof addr === "object" && addr !== null ? addr.port : port;
      const hostHeader = req.headers.host ?? "";
      if (!loopbackNames(listening).some((n) => n === hostHeader)) {
        res
          .writeHead(403, { "content-type": "text/plain" })
          .end("Forbidden host.");
        return;
      }

      // Writes. The Host check above doesn't stop a page on another site from
      // sending a simple cross-origin POST to localhost (text/plain, no
      // preflight): its response is unreadable, but the write still lands, so
      // a note it posts would reach the agent as the user's own. A browser
      // attaches its Origin to every such request, so a foreign one is
      // refused, and a POST must be JSON, which no simple request can be. PUT
      // and DELETE need a preflight cross-site, which the bridge never grants.
      if (method !== "GET" && method !== "HEAD") {
        const origin = req.headers.origin;
        if (
          origin !== undefined &&
          !loopbackNames(listening).some((n) => origin === `http://${n}`)
        ) {
          sendJson(res, 403, { error: "Forbidden origin." });
          return;
        }
        const type = (req.headers["content-type"] ?? "").toLowerCase();
        if (method === "POST" && !type.startsWith("application/json")) {
          sendJson(res, 415, { error: "Send application/json." });
          return;
        }
      }

      if (
        method === "GET" &&
        (pathname === "/" || pathname === "/index.html")
      ) {
        const html = readFileSync(harnessFile, "utf8").replaceAll(
          "{{EDITOR_VERSION}}",
          EDITOR_VERSION,
        );
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      if (method === "GET" && pathname === "/identity") {
        sendJson(res, 200, {
          pid: process.pid,
          cwd: resolve(cwd),
          mode: customBlockPath ? "custom-block" : "template",
          path: workingPath,
        });
        return;
      }

      if (method === "GET" && pathname === "/custom-block") {
        if (!customBlockPath) {
          res.writeHead(204).end();
          return;
        }
        const view = readBlockView();
        if (view.ok) sendJson(res, 200, view.payload);
        else sendJson(res, 422, { error: view.error });
        return;
      }

      if (method === "POST" && pathname === "/data-source/fetch") {
        if (!customBlockPath) {
          res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
          return;
        }
        const view = readBlockView();
        if (!view.ok) {
          sendJson(res, 422, { error: view.error });
          return;
        }
        // The recipe gate runs before the page's request is even read: a
        // recipe `custom-block validate` rejects is never sent anywhere.
        const recipe = view.def.dataSourcePreview;
        const refusal = recipeRefusal(view.def);
        if (!recipe || refusal !== null) {
          sendJson(res, recipe ? 422 : 409, { error: refusal });
          return;
        }
        // Only fieldValues is read: the recipe (URL, headers) never comes from the page.
        const body = await readJsonBody(req);
        const fieldValues =
          body?.fieldValues &&
          typeof body.fieldValues === "object" &&
          !Array.isArray(body.fieldValues)
            ? (body.fieldValues as Record<string, unknown>)
            : {};
        const result = await runRecipe(recipe, fieldValues, { env });
        if (result.ok) {
          sendJson(res, 200, {
            values: result.values,
            unmapped: result.unmapped,
          });
        } else {
          sendJson(res, 502, { error: result.error });
        }
        return;
      }

      if (method === "GET" && pathname === "/template") {
        if (customBlockPath) {
          const view = readBlockView();
          if (view.ok) sendJson(res, 200, view.template);
          else sendJson(res, 422, { error: view.error });
          return;
        }
        const content = readWorkingFile(workingPath);
        if (content === null) {
          res.writeHead(204).end(); // no working file yet — page inits empty
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(content));
        return;
      }

      if (method === "GET" && pathname === "/events") {
        res.writeHead(200, {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          connection: "keep-alive",
        });
        const client = createSseClient(res);
        client.send("ready", "event: ready\ndata: {}\n\n");
        clients.add(client);
        const ping = setInterval(
          () => client.send("ping", ": ping\n\n"),
          15000,
        );
        req.on("close", () => {
          clearInterval(ping);
          clients.delete(client);
          client.close();
        });
        return;
      }

      if (method === "POST" && pathname === "/content") {
        const body = await readJsonBody(req);
        const content = body?.content;
        if (body?.baseline) {
          // Post-apply snapshot: this is the editor's normalized view of the
          // caller's content, not a user edit.
          state.baseline = content ?? null;
          state.editorCurrent = content ?? null;
          state.divergent = false;
        } else {
          state.editorCurrent = content ?? null;
          state.divergent =
            state.baseline !== null && !deepEqual(content, state.baseline);
        }
        res.writeHead(204).end();
        return;
      }

      if (method === "GET" && pathname === "/content") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(getEditorState()));
        return;
      }

      if (method === "POST" && pathname === "/annotations") {
        const body = await readJsonBody(req);
        const parsed = readNoteText(body?.text);
        if ("error" in parsed) {
          res.writeHead(400, { "content-type": "text/plain" });
          res.end(parsed.error);
          return;
        }
        if (state.annotations.length >= NOTE_QUEUE_MAX) {
          res.writeHead(400, { "content-type": "text/plain" });
          res.end("The note queue is full (40).");
          return;
        }
        const blockId = readOptionalId(body?.blockId);
        let parentBlockId = readOptionalId(body?.parentBlockId);
        if (parentBlockId === blockId) parentBlockId = null;
        const annotation: Annotation = {
          id: mintAnnotationId(),
          blockId,
          parentBlockId,
          blockType: readBlockType(body?.blockType),
          label: readLabel(body?.label),
          text: parsed.text,
          createdAt: Date.now(),
        };
        state.annotations.push(annotation);
        res.writeHead(201, { "content-type": "application/json" });
        res.end(JSON.stringify(annotation));
        return;
      }

      const noteId = annotationIdFromPath(pathname);
      if (noteId && (method === "PUT" || method === "DELETE")) {
        if (method === "DELETE") {
          const index = state.annotations.findIndex(
            (note) => note.id === noteId,
          );
          if (index < 0) {
            noteNotFound(res);
            return;
          }
          state.annotations.splice(index, 1);
          res.writeHead(204).end();
          return;
        }
        // Find the note after the body arrives: a DELETE or a consuming reload
        // can change the list while it does, and an index found earlier then
        // points at another note or past the end.
        const body = await readJsonBody(req);
        const index = state.annotations.findIndex((note) => note.id === noteId);
        if (index < 0) {
          noteNotFound(res);
          return;
        }
        const parsed = readNoteText(body?.text);
        if ("error" in parsed) {
          res.writeHead(400, { "content-type": "text/plain" });
          res.end(parsed.error);
          return;
        }
        const updated: Annotation = {
          ...state.annotations[index],
          text: parsed.text,
        };
        state.annotations[index] = updated;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(updated));
        return;
      }

      if (method === "POST" && pathname === "/reload") {
        const body = await readJsonBody(req);
        if (fetchOption && customBlockPath) await refreshFetched();
        const result = reload({
          consumeAnnotations: body?.consumeAnnotations === true,
        });
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(result));
        return;
      }

      if (method === "POST" && pathname === "/shutdown") {
        if (!onShutdown) {
          res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
          return;
        }
        res.once("finish", onShutdown);
        sendJson(res, 200, { ok: true });
        return;
      }

      res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
    } catch (err) {
      res.writeHead(400, { "content-type": "text/plain" });
      res.end(`Bad request: ${(err as Error).message}`);
    }
  });

  return new Promise<void>((resolveListen, rejectListen) => {
    // listen() reports failures (e.g. EADDRINUSE) as an 'error' event, not a
    // throw — without this the error would be unhandled and crash the process.
    const onListenError = (err: Error) => rejectListen(err);
    server.once("error", onListenError);
    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", onListenError);
      resolveListen();
    });
  }).then(() => {
    firstFetch =
      fetchOption && customBlockPath ? refreshFetched() : Promise.resolve();
    return firstFetch.then(
      () =>
        new Promise<BridgeHandle>((resolvePromise) => {
          const address = server.address();
          const actualPort =
            typeof address === "object" && address !== null
              ? address.port
              : port;
          resolvePromise({
            server,
            port: actualPort,
            url: `http://localhost:${actualPort}/`,
            workingPath,
            getEditorState,
            reload,
            lastFetch,
            close: () =>
              new Promise<void>((r) => {
                for (const c of clients) c.end();
                clients.clear();
                server.close(() => r());
              }),
          });
        }),
      (err: unknown) =>
        new Promise<never>((_resolve, rejectPromise) => {
          server.close(() => rejectPromise(err));
          // close() waits for open connections, and one still sending its
          // headers would hold the startup error until the headers timeout.
          server.closeAllConnections();
        }),
    );
  });
}

export interface PreferringHandle extends BridgeHandle {
  fellBack: boolean;
  preferredPort?: number;
}

/**
 * Start the bridge on `preferredPort`, falling back to an OS-assigned free port
 * when that one is occupied — so a busy port never fails the launch. The page
 * uses relative URLs, so the actual port is discovered, not assumed. The
 * returned handle carries `fellBack: true` when it landed on a different port.
 */
export async function startBridgePreferring({
  preferredPort = DEFAULT_PORT,
  ...opts
}: StartBridgeOptions & {
  preferredPort?: number;
} = {}): Promise<PreferringHandle> {
  try {
    const handle = await startBridge({ ...opts, port: preferredPort });
    return { ...handle, fellBack: false };
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "EADDRINUSE") throw err;
    const handle = await startBridge({ ...opts, port: 0 });
    return { ...handle, fellBack: true, preferredPort };
  }
}
