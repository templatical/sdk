// The format registry. A new @templatical/import-* converter is ONE entry here
// and nothing else: reference/import.md documents the routing rule rather than
// the list, and `--list-formats` answers what is resolvable at runtime. That is
// what lets a new importer ship without a skill edit.

import { existsSync, readFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { Parser } from "htmlparser2";
import { flagValue, type ParsedArgs } from "../args";
import { emitResult } from "../output";
import {
  EXIT,
  InputError,
  MissingDependencyError,
  resolveFrom,
  UsageError,
  writeTemplateFile,
} from "../io";
import { resolveOptional } from "../resolve-optional";
import {
  isLocaleTag,
  type CustomFont,
  type ImportReport,
} from "@templatical/types";
import { WORKING_DIR } from "../../live/index";

interface FormatSpec {
  pkg: string;
  /** The converter's exported function name. */
  fn: string;
  /**
   * What the converter is handed. `json` parses the source first, `text` passes
   * it through, and `stripo` unpacks a `{ html, css }` envelope — Stripo is the
   * one format whose export may arrive as either shape.
   */
  input: "json" | "text" | "stripo";
}

export const FORMATS: Record<string, FormatSpec> = {
  unlayer: {
    pkg: "@templatical/import-unlayer",
    fn: "convertUnlayerTemplate",
    input: "json",
  },
  beefree: {
    pkg: "@templatical/import-beefree",
    fn: "convertBeeFreeTemplate",
    input: "json",
  },
  stripo: {
    pkg: "@templatical/import-stripo",
    fn: "convertStripoTemplate",
    input: "stripo",
  },
  topol: {
    pkg: "@templatical/import-topol",
    fn: "convertTopolTemplate",
    input: "json",
  },
  chamaileon: {
    pkg: "@templatical/import-chamaileon",
    fn: "convertChamaileonTemplate",
    input: "json",
  },
  "easy-email-pro": {
    pkg: "@templatical/import-easy-email-pro",
    fn: "convertEasyEmailProTemplate",
    input: "json",
  },
  mjml: {
    pkg: "@templatical/import-mjml",
    fn: "convertMjmlTemplate",
    input: "text",
  },
  html: {
    pkg: "@templatical/import-html",
    fn: "convertHtmlTemplate",
    input: "text",
  },
};

/**
 * Class tokens on real elements. The parser does not read `data-class` as
 * `class`, and it does not turn style or script contents into elements, so a
 * class name written in CSS or in a script string is not a Stripo signal.
 */
function markupClassTokens(html: string): string[] {
  const tokens: string[] = [];
  const parser = new Parser({
    onopentag(name, attribs) {
      if (name === "style" || name === "script") return;
      const value = attribs.class;
      if (!value) return;
      tokens.push(...value.trim().split(/\s+/).filter(Boolean));
    },
  });
  parser.end(html);
  return tokens;
}

/** Stripo's own class prefixes, which survive both of its export shapes. */
function looksLikeStripoHtml(html: unknown): boolean {
  if (typeof html !== "string" || html.trim().length === 0) return false;
  const tokens = markupClassTokens(html);
  if (
    tokens.some(
      (t) =>
        t === "esd-stripe" ||
        t === "esd-structure" ||
        t === "esd-container-frame" ||
        t.startsWith("esd-block-"),
    )
  ) {
    return true;
  }
  return tokens.some(
    (t) =>
      t === "es-wrapper" || t === "es-content-body" || t === "es-header-body",
  );
}

/** Easy Email Pro marks its own nodes `standard-*`; OSS Easy Email does not. */
function hasStandardType(node: unknown): boolean {
  if (!node || typeof node !== "object") return false;
  const n = node as { type?: unknown; children?: unknown };
  if (typeof n.type === "string" && n.type.startsWith("standard-")) return true;
  if (Array.isArray(n.children)) return n.children.some(hasStandardType);
  return false;
}

interface JsonExport {
  body?: { rows?: unknown; type?: unknown };
  page?: { rows?: unknown };
  tagName?: unknown;
  content?: { type?: unknown };
  type?: unknown;
  html?: unknown;
}

/**
 * A parsed JSON object, or `undefined` when `content` is not JSON. `null`
 * means it parsed and is not one of the known exports. String values are not
 * scanned: a class name inside an Unlayer row is not a Stripo document. The
 * `{ html, css }` envelope is the exception, and only its `html` field is.
 */
function detectJsonExport(content: string): string | null | undefined {
  let obj: JsonExport;
  try {
    obj = JSON.parse(content) as JsonExport;
  } catch {
    return undefined;
  }
  // Unlayer designs come from editor.saveDesign(): { body: { rows } }.
  if (obj.body?.rows) return "unlayer";
  // Beefree templates: { page: { rows } }.
  if (obj.page?.rows) return "beefree";
  // Topol designs are an MJML-shaped tree rooted at the global style.
  if (obj.tagName === "mj-global-style") return "topol";
  // Chamaileon getDocument(): { body: { type: "body" } }. Unlayer's
  // { body: { rows } } is matched above, so the order between them matters.
  if (obj.body?.type === "body") return "chamaileon";
  // Easy Email Pro persist: { content: { type: "page" } } or a bare page,
  // distinguished from OSS Easy Email by its `standard-*` node types.
  const page =
    obj.content?.type === "page"
      ? obj.content
      : obj.type === "page"
        ? obj
        : null;
  if (page && hasStandardType(page)) return "easy-email-pro";
  // A plugin host often persists the whole getTemplateData() object.
  if (typeof obj.html === "string" && looksLikeStripoHtml(obj.html)) {
    return "stripo";
  }
  return null;
}

/** Guess the source format, or null when the caller must pass --format. */
export function detectFormat(fileName: string, content: string): string | null {
  const ext = extname(fileName).toLowerCase();
  const trimmed = content.trimStart();

  // MJML is decided before both the extension check and the generic `<` branch:
  // an MJML document saved as .html is still MJML, and reading it as HTML
  // silently produces a table-soup import that looks like a bad converter.
  if (ext === ".mjml") return "mjml";
  if (/^<(\?xml[^>]*\?>\s*)?<?\s*mjml[\s>]/i.test(trimmed)) return "mjml";
  if (/^<\s*mj-body[\s>]/i.test(trimmed)) return "mjml";

  // JSON exports are objects. Their string values can contain Stripo class
  // names, so the markup scan below does not see this text. A `.json` file
  // whose text starts with `{` and does not parse is not markup either.
  // Any other extension still falls through, so `{not json` in an `.html`
  // file stays on the markup path.
  if (trimmed.startsWith("{")) {
    const detected = detectJsonExport(content);
    if (detected !== undefined) return detected;
    if (ext === ".json") return null;
  }

  // Stripo's compiled HTML shares `.html` and a leading `<` with generic HTML,
  // so the class check runs before that branch.
  if (looksLikeStripoHtml(content)) return "stripo";

  if (ext === ".html" || ext === ".htm") return "html";
  if (trimmed.startsWith("<")) return "html";
  return null;
}

/** Split a Stripo source into html + css, whichever shape it arrived in. */
export function unpackStripoSource(source: string): {
  html: string;
  css?: string;
} {
  const trimmed = source.trimStart();
  if (trimmed.startsWith("{")) {
    try {
      const obj = JSON.parse(source) as { html?: unknown; css?: unknown };
      if (typeof obj?.html === "string") {
        return {
          html: obj.html,
          css: typeof obj.css === "string" ? obj.css : undefined,
        };
      }
    } catch {
      // Not an envelope after all — treat the whole thing as markup.
    }
  }
  return { html: source };
}

/** The stylesheet a plugin host wrote beside an HTML export, if there is one. */
function siblingCss(sourcePath: string, source: string): string | undefined {
  // A JSON envelope carries its own css; only a bare .html file has a sibling.
  if (source.trimStart().startsWith("{")) return undefined;
  const cssPath = sourcePath.replace(/\.[^.]+$/, ".css");
  if (cssPath === sourcePath || !existsSync(cssPath)) return undefined;
  return readFileSync(cssPath, "utf8");
}

export interface ReportCounts {
  total: number;
  converted: number;
  approximated: number;
  htmlFallback: number;
  skipped: number;
  warnings: string[];
}

/**
 * Status counts from a converter's report. Derived from `report.entries` (every
 * entry carries a `status`) rather than each package's own `summary` shape, so
 * it works identically across all three converters and any future one.
 */
export function summarizeReport(report: unknown): ReportCounts {
  const r = report as
    { entries?: Array<{ status?: string }>; warnings?: string[] } | undefined;
  const counts: ReportCounts = {
    total: 0,
    converted: 0,
    approximated: 0,
    htmlFallback: 0,
    skipped: 0,
    warnings: r?.warnings ?? [],
  };
  for (const e of r?.entries ?? []) {
    counts.total++;
    if (e.status === "converted") counts.converted++;
    else if (e.status === "approximated") counts.approximated++;
    else if (e.status === "html-fallback") counts.htmlFallback++;
    else if (e.status === "skipped") counts.skipped++;
  }
  return counts;
}

async function listFormats(cwd: string): Promise<number> {
  const formats: Array<{
    format: string;
    package: string;
    available: boolean;
  }> = [];
  for (const [format, spec] of Object.entries(FORMATS)) {
    formats.push({
      format,
      package: spec.pkg,
      available: (await resolveOptional(spec.pkg, cwd)) !== null,
    });
  }
  emitResult({ formats }, () =>
    formats
      .map(
        (f) =>
          `  ${f.format.padEnd(14)} ${f.package}${f.available ? "" : "  (not installed)"}`,
      )
      .join("\n"),
  );
  return EXIT.ok;
}

export async function runImport(args: ParsedArgs): Promise<number> {
  const cwd = flagValue(args, "cwd") ?? process.cwd();
  if (args.flags["list-formats"]) return listFormats(cwd);

  const file = args.positional[0];
  if (!file) throw new UsageError("import needs a source file.");
  // The importers normalize `_` to `-`, so `de_AT` is accepted as they are.
  const defaultLocale = flagValue(args, "default-locale");
  if (
    args.flags["default-locale"] !== undefined &&
    !isLocaleTag(defaultLocale?.replaceAll("_", "-") ?? "")
  ) {
    throw new UsageError(
      `--default-locale needs a language tag such as en or de-AT${defaultLocale === undefined ? "" : `, not "${defaultLocale}"`}.`,
    );
  }
  const path = resolveFrom(file, cwd);

  let source: string;
  try {
    source = readFileSync(path, "utf8");
  } catch {
    throw new InputError(`Could not read ${file}`);
  }

  const known = Object.keys(FORMATS).join(", ");
  const requested = flagValue(args, "format");
  if (requested && !FORMATS[requested]) {
    throw new UsageError(
      `Unknown --format "${requested}". Known formats: ${known}.`,
    );
  }
  const format = requested ?? detectFormat(path, source);
  if (!format) {
    throw new InputError(
      `Could not detect the format of ${file}. Pass --format with one of: ${known}.`,
    );
  }

  const spec = FORMATS[format];
  const mod = await resolveOptional<Record<string, unknown>>(spec.pkg, cwd);
  if (!mod) {
    throw new MissingDependencyError(
      spec.pkg,
      `Importing ${format} needs ${spec.pkg}, which isn't installed.\n  npm install ${spec.pkg}`,
    );
  }
  const convert = mod[spec.fn] as (
    input: unknown,
    options?: unknown,
  ) => {
    content: unknown;
    report: ImportReport;
    customFonts?: CustomFont[];
  };

  let content: unknown;
  let report: ImportReport;
  let customFonts: CustomFont[] = [];
  if (spec.input === "stripo") {
    // Plugin storage keeps the stylesheet out of the markup — either beside the
    // html in one JSON envelope, or as a sibling .css file the host wrote next
    // to it. Without the CSS every block imports unstyled, which reads as a
    // broken converter rather than a missing file.
    const unpacked = unpackStripoSource(source);
    const css = unpacked.css ?? siblingCss(path, source);
    ({
      content,
      report,
      customFonts = [],
    } = convert(unpacked.html, {
      ...(css ? { css } : {}),
      defaultLocale,
    }));
  } else {
    let input: unknown = source;
    if (spec.input === "json") {
      try {
        input = JSON.parse(source);
      } catch (err) {
        throw new InputError(
          `${file} is not valid JSON: ${(err as Error).message}`,
        );
      }
    }
    ({ content, report, customFonts = [] } = convert(input, { defaultLocale }));
  }

  const outFlag = flagValue(args, "out");
  const written = writeTemplateFile(
    outFlag ?? `${WORKING_DIR}/${basename(path, extname(path))}.json`,
    content,
    cwd,
  );

  const counts = summarizeReport(report);
  const lossy = counts.htmlFallback + counts.skipped > 0;
  emitResult({ format, file: written, report, customFonts }, () =>
    [
      `Imported ${format} to ${written}`,
      `  ${counts.converted} converted, ${counts.approximated} approximated, ${counts.htmlFallback} html fallback, ${counts.skipped} skipped`,
      ...counts.warnings.map((w) => `  ! ${w}`),
      lossy
        ? "  Import is lossy. Open it in live mode and refine the fallback blocks."
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return EXIT.ok;
}
