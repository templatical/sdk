import { SdkError } from "@templatical/types";
import {
  canonicalFontStack,
  createDefaultTemplateContent,
  createSectionBlock,
  DEFAULT_TEMPLATE_DEFAULTS,
  isLocaleTag,
} from "@templatical/types";
import type {
  Block,
  TemplateContent,
  TemplateSettings,
} from "@templatical/types";
import { parseColor, parsePx } from "./attribute-parser";
import { noteValue } from "./note-value";
import { convertLeaf, isLeafType, type MapContext } from "./block-mapper";
import {
  contextFromPage,
  hasLogic,
  hasNodeContent,
  isUnset,
  logicExpression,
  readAttr,
  unwrapDocument,
  withWidgetInput,
} from "./normalize";
import {
  applyWrapper,
  buildTopLevel,
  insideWidth,
  withContentWidth,
} from "./section-builder";
import type {
  EasyEmailProDocument,
  EasyEmailProNode,
  EasyEmailProPage,
  EasyEmailProTextNode,
  ImportReportEntry,
  ImportResult,
} from "./types";

export interface ConvertEasyEmailProOptions {
  /** Used when the source declares no default language. */
  defaultLocale?: string;
}

const INVALID_MESSAGE =
  "Invalid Easy Email Pro template: expected a page JSON object (EmailTemplate { subject, content } or the page element).";
const OSS_MESSAGE =
  "Invalid Easy Email Pro template: this looks like open-source Easy Email JSON, not Easy Email Pro (expected standard-* children).";
const EMPTY_WARNING =
  "No convertible content was found in the Easy Email Pro page. Check that page.children holds at least one standard-section.";
const MOBILE_WARNING =
  "mobileAttributes were dropped: the importer doesn't map Easy Email Pro's mobile values, so phones show the desktop values.";

function varWarning(resolved: number, unresolved: number): string {
  return `Resolved ${resolved} $var() values, ${unresolved} left unresolved.`;
}

const OSS_CHILD_TYPES = new Set([
  "section",
  "column",
  "text",
  "button",
  "image",
  "wrapper",
  "hero",
  "navbar",
  "social",
]);

const STRUCTURE_TYPES = new Set([
  "standard-section",
  "standard-wrapper",
  "standard-hero",
]);

const WIDGET_TYPES = new Set(["section_widget", "wrapper_widget"]);

/**
 * Header and footer bands. Easy Email Pro renders each as an `mj-wrapper`
 * carrying the node's own attributes around `data.content`, whose items are
 * page children.
 */
const PAGE_BAND_TYPES = new Set(["page-header", "page-footer"]);

/**
 * `DEFAULT_TEMPLATE_DEFAULTS` is typed `Partial<TemplateSettings>` so a
 * consumer can override any subset, but its own literal always sets the six
 * required fields. Narrowing once here is what lets each fallback come out as
 * `number`/`string`/`boolean` rather than `| undefined`.
 */
const REQUIRED_DEFAULTS = DEFAULT_TEMPLATE_DEFAULTS as Required<
  Pick<
    TemplateSettings,
    | "width"
    | "backgroundColor"
    | "textColor"
    | "linkUnderline"
    | "fontFamily"
    | "locale"
  >
>;

/** The `defaultLocale` option as a tag, else `"en"` with a warning naming it. */
function defaultLanguage(
  value: string | undefined,
  warnings: string[],
): string {
  if (!value) return "en";
  const locale = value.replaceAll("_", "-");
  if (isLocaleTag(locale)) return locale;
  warnings.push(
    `Ignored defaultLocale "${value}": unsupported language tag. Used "en".`,
  );
  return "en";
}

/**
 * Convert an Easy Email Pro page (or EmailTemplate envelope) into a
 * Templatical template. Accepts a bare `page` element, an
 * `EmailTemplate { subject, content }` envelope, or a JSON string of either.
 */
export function convertEasyEmailProTemplate(
  doc: EasyEmailProDocument | EasyEmailProPage | string,
  options: ConvertEasyEmailProOptions = {},
): ImportResult {
  const root: unknown = typeof doc === "string" ? safeParse(doc) : doc;

  if (typeof root !== "object" || root === null || Array.isArray(root)) {
    throw new SdkError(INVALID_MESSAGE, { code: "invalid_source" });
  }

  const unwrapped = unwrapDocument(root);
  if (unwrapped.page.type !== "page") {
    throw new SdkError(INVALID_MESSAGE, { code: "invalid_source" });
  }
  const page = unwrapped.page as EasyEmailProPage;
  const subject = unwrapped.subject;
  assertChildLists(page);
  assertNotOss(page);

  const warnings: string[] = [];
  const entries: ImportReportEntry[] = [];
  const blocks: Block[] = [];
  const resolve = contextFromPage(page);
  const data = isPlainObject(page.data) ? page.data : {};
  const settings = readSettings(page, data, resolve);
  settings.locale = defaultLanguage(options.defaultLocale, warnings);
  const map: MapContext = { resolve, warnings, contentWidth: settings.width };

  const subjectRaw = typeof subject === "string" ? subject.trim() : "";
  if (subjectRaw) {
    warnings.push(
      `Document subject "${subject}" has no TemplateSettings field and was dropped.`,
    );
  }
  if (Array.isArray(data.fonts) && data.fonts.length > 0) {
    warnings.push(
      "Dropped fonts[] — Templatical templates have no document-level font table.",
    );
  }
  if (isNonEmptyHeadStyles(data.headStyles)) {
    warnings.push(
      "Dropped headStyles — Templatical templates have no document-level head-style table.",
    );
  }
  if (
    isPlainObject(data.classAttributes) &&
    Object.keys(data.classAttributes).length > 0
  ) {
    warnings.push(
      "Dropped classAttributes — class-based MJML attribute cascade is not applied.",
    );
  }

  for (const child of page.children ?? []) {
    if (!isElement(child)) continue;
    walkNode(child, map, entries, blocks);
  }

  if (hasMobileAttributes(page)) {
    warnings.push(MOBILE_WARNING);
  }

  if (resolve.stats.resolved > 0 || resolve.stats.unresolved > 0) {
    warnings.push(varWarning(resolve.stats.resolved, resolve.stats.unresolved));
  }

  if (blocks.length === 0) {
    warnings.push(EMPTY_WARNING);
  }

  const defaults = createDefaultTemplateContent();
  const content: TemplateContent = {
    ...defaults,
    blocks,
    settings: {
      ...defaults.settings,
      ...settings,
    },
  };

  const summary = {
    total: entries.length,
    converted: entries.filter((e) => e.status === "converted").length,
    approximated: entries.filter((e) => e.status === "approximated").length,
    htmlFallback: entries.filter((e) => e.status === "html-fallback").length,
    skipped: entries.filter((e) => e.status === "skipped").length,
  };

  return { content, report: { entries, warnings, summary }, customFonts: [] };
}

function readSettings(
  page: EasyEmailProPage,
  data: Record<string, unknown>,
  resolve: MapContext["resolve"],
): TemplateSettings {
  const width =
    parsePx(readAttr(page, "width", resolve)) ?? REQUIRED_DEFAULTS.width;
  // Page `background-color` is the viewport band. `content-background-color`
  // is the section fill fallback (section-builder), never a settings field.
  const backgroundColor =
    parseColor(readAttr(page, "background-color", resolve)) ??
    REQUIRED_DEFAULTS.backgroundColor;
  const fontFamilyRaw = readAttr(page, "font-family", resolve);
  const fontFamily =
    (typeof fontFamilyRaw === "string" && !isUnset(fontFamilyRaw)
      ? canonicalFontStack(fontFamilyRaw)
      : "") || REQUIRED_DEFAULTS.fontFamily;
  const textColor =
    parseColor(readAttr(page, "color", resolve)) ?? REQUIRED_DEFAULTS.textColor;
  const linkColor = parseColor(readAttr(page, "link-color", resolve));
  const deco = readAttr(page, "link-text-decoration", resolve);
  const linkUnderline =
    deco === "underline"
      ? true
      : deco === "none"
        ? false
        : REQUIRED_DEFAULTS.linkUnderline;
  const preheaderRaw =
    typeof data.preheader === "string" ? data.preheader.trim() : "";

  return {
    width,
    backgroundColor,
    textColor,
    fontFamily,
    linkUnderline,
    locale: REQUIRED_DEFAULTS.locale,
    ...(linkColor ? { linkColor } : {}),
    ...(preheaderRaw ? { preheaderText: preheaderRaw } : {}),
  };
}

function walkNode(
  node: EasyEmailProNode & { type: string },
  map: MapContext,
  entries: ImportReportEntry[],
  blocks: Block[],
): void {
  if (node.type === "placeholder") return;

  const logic = node.logic;
  const logicOn = hasLogic(logic);
  if (
    logicOn &&
    !(isPageBand(node) ? bandContent(node).length > 0 : hasNodeContent(node))
  ) {
    entries.push({
      sourceType: node.type,
      blockType: null,
      status: "skipped",
      note: `Skipped empty logic (${noteValue(logicExpression(logic))})`,
    });
    return;
  }

  if (typeof node.type === "string" && WIDGET_TYPES.has(node.type)) {
    const from = entries.length;
    const data = isPlainObject(node.data) ? node.data : {};
    const input = isPlainObject(data.input) ? data.input : undefined;
    const inner: MapContext = {
      ...map,
      resolve: withWidgetInput(map.resolve, input),
    };
    for (const child of node.children ?? []) {
      if (!isElement(child)) continue;
      walkNode(child, inner, entries, blocks);
    }
    markApproximated(
      entries,
      from,
      `${noteValue(node.type)} flattened; $var resolved from data.input`,
      {
        sourceType: node.type,
      },
    );
    if (logicOn) {
      markApproximated(
        entries,
        from,
        `logic ${noteValue(logicExpression(logic))}`,
      );
    }
    return;
  }

  const from = entries.length;
  if (typeof node.type === "string" && STRUCTURE_TYPES.has(node.type)) {
    const converted = buildTopLevel(node, map);
    for (const block of converted.blocks) blocks.push(block);
    for (const entry of converted.entries) entries.push(entry);
  } else if (PAGE_BAND_TYPES.has(node.type)) {
    // `PAGE_BAND_TYPES.has` rather than `isPageBand`: the parameter is already
    // `EasyEmailProNode & { type: string }`, and that predicate's false branch
    // would erase `node` to `never`.
    walkBand(node, map, entries, blocks);
  } else {
    const converted = convertLeaf(node, map);
    for (const entry of converted.entries) entries.push(entry);
    if (converted.blocks.length > 0) {
      if (isLeafType(node.type)) {
        blocks.push(wrapInSection(converted.blocks));
      } else {
        blocks.push(...converted.blocks);
      }
    }
  }

  if (logicOn) {
    markApproximated(
      entries,
      from,
      `logic ${noteValue(logicExpression(logic))}`,
    );
  }
}

/**
 * A band's content walks as page children, so sections, wrappers, widgets and
 * bare leaves all convert as they would at the top. The band's own paint then
 * lands on the resulting sections, the way a `standard-wrapper`'s does.
 */
function walkBand(
  node: PageBand,
  map: MapContext,
  entries: ImportReportEntry[],
  blocks: Block[],
): void {
  const inner = withContentWidth(map, insideWidth(map.contentWidth, node, map));
  const bandBlocks: Block[] = [];
  const bandEntries: ImportReportEntry[] = [];
  for (const child of bandContent(node)) {
    walkNode(child, inner, bandEntries, bandBlocks);
  }
  if (bandBlocks.length === 0 && bandEntries.length === 0) {
    entries.push({
      sourceType: node.type,
      blockType: null,
      status: "skipped",
      note: `An empty ${noteValue(node.type)} produces nothing.`,
    });
    return;
  }
  applyWrapper(node, bandBlocks, bandEntries, map);
  for (const block of bandBlocks) blocks.push(block);
  for (const entry of bandEntries) entries.push(entry);
}

type PageBand = EasyEmailProNode & { type: string };

function isPageBand(node: EasyEmailProNode): node is PageBand {
  return typeof node.type === "string" && PAGE_BAND_TYPES.has(node.type);
}

function bandContent(
  node: EasyEmailProNode,
): Array<EasyEmailProNode & { type: string }> {
  const content = isPlainObject(node.data) ? node.data.content : undefined;
  if (!Array.isArray(content)) return [];
  return content.filter(
    (child): child is EasyEmailProNode & { type: string } =>
      isPlainObject(child) && isElement(child as EasyEmailProNode),
  );
}

function wrapInSection(blocks: Block[]): Block {
  const section = createSectionBlock();
  section.columns = "1";
  section.children = [blocks];
  return section;
}

function markApproximated(
  entries: ImportReportEntry[],
  from: number,
  extra: string,
  rewrite?: { sourceType: string },
): void {
  for (let i = from; i < entries.length; i++) {
    const entry = entries[i];
    if (rewrite) entry.sourceType = rewrite.sourceType;
    if (entry.status === "converted") entry.status = "approximated";
    entry.note = entry.note ? `${entry.note} ${extra}` : extra;
  }
}

function hasMobileAttributes(node: unknown): boolean {
  if (!isPlainObject(node)) return false;
  const mobile = node.mobileAttributes;
  if (isPlainObject(mobile) && Object.keys(mobile).length > 0) return true;
  const band = isPageBand(node as EasyEmailProNode)
    ? bandContent(node as EasyEmailProNode)
    : [];
  const children = Array.isArray(node.children) ? node.children : [];
  for (const child of [...children, ...band]) {
    if (hasMobileAttributes(child)) return true;
  }
  return false;
}

/** Validate children and page-band content before traversal can lose or dereference entries. */
function assertChildLists(node: EasyEmailProNode): void {
  if (node.children !== undefined) {
    if (!Array.isArray(node.children))
      throw new SdkError(INVALID_MESSAGE, { code: "invalid_source" });
    for (const child of node.children) {
      if (!isPlainObject(child))
        throw new SdkError(INVALID_MESSAGE, { code: "invalid_source" });
      if (isElement(child)) {
        assertChildLists(child);
      } else if (typeof child.text !== "string") {
        throw new SdkError(INVALID_MESSAGE, { code: "invalid_source" });
      }
    }
  }
  if (isPageBand(node)) {
    const content = isPlainObject(node.data) ? node.data.content : undefined;
    if (Array.isArray(content)) {
      for (const child of content) {
        if (!isPlainObject(child) || !isElement(child as EasyEmailProNode)) {
          throw new SdkError(INVALID_MESSAGE, { code: "invalid_source" });
        }
        assertChildLists(child as EasyEmailProNode);
      }
    }
  }
}

function assertNotOss(page: EasyEmailProPage): void {
  const children = page.children ?? [];
  for (const child of children) {
    if (!child || typeof child !== "object") continue;
    const type = (child as EasyEmailProNode).type;
    if (typeof type !== "string") continue;
    if (OSS_CHILD_TYPES.has(type)) {
      throw new SdkError(OSS_MESSAGE, { code: "invalid_source" });
    }
    break;
  }
}

function isElement(
  node: EasyEmailProNode | EasyEmailProTextNode,
): node is EasyEmailProNode & { type: string } {
  return typeof node.type === "string" && node.type !== "";
}

function isNonEmptyHeadStyles(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return isPlainObject(value) && Object.keys(value).length > 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new SdkError(INVALID_MESSAGE, { code: "invalid_source" });
  }
}
