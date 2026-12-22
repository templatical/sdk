import type { CheerioAPI } from "cheerio";
import {
  canonicalFontStack,
  DEFAULT_TEMPLATE_DEFAULTS,
  isLocaleTag,
  resolveContentDirection,
} from "@templatical/types";
import type {
  ContentDirection,
  TemplateContent,
  TemplateSettings,
} from "@templatical/types";
import { parseColor, parsePxValue } from "./attribute-parser";
import {
  childElements,
  findByTag,
  tagOf,
  type AttributeCascade,
} from "./attribute-resolver";

/** `mj-head` children this module reads; anything else is warned about. */
const CONSUMED_HEAD_TAGS = new Set([
  "mj-attributes",
  "mj-preview",
  "mj-font",
  "mj-style",
  "mj-title",
]);

/**
 * `DEFAULT_TEMPLATE_DEFAULTS` is typed `Partial<TemplateSettings>` so a
 * consumer can override any subset of it, but its own literal (see
 * `packages/types/src/defaults.ts`) always sets exactly the six required
 * `TemplateSettings` fields — `linkColor` and `preheaderText` are the two
 * optional ones and are correctly absent from it. Narrowing the type once
 * here, rather than at every read below, is what lets `width`, `fontFamily`
 * and the rest come out as `number`/`string`/`boolean` instead of `| undefined`.
 */
const REQUIRED_TEMPLATE_DEFAULTS = DEFAULT_TEMPLATE_DEFAULTS as Required<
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

interface AnchorRule {
  color?: string;
  underline?: boolean;
}

/**
 * The document's `a { … }` rule: `settings.linkColor` and `settings.linkUnderline`.
 *
 * This is the reverse of how the renderer emits those settings — as a global
 * anchor rule — so a template that round-trips keeps both. A stylesheet with
 * no anchor rule leaves both unset.
 */
export function readHeadAnchor($: CheerioAPI): AnchorRule {
  const styleCss = findByTag($, "mj-style")
    .toArray()
    .map((el) => $(el).text())
    .join("\n");
  return readAnchorRule(styleCss);
}

/**
 * Read the `a { … }` declarations out of the concatenated `mj-style` blocks.
 * A stylesheet with no anchor rule leaves both unset.
 */
function readAnchorRule(css: string): AnchorRule {
  const rule: AnchorRule = {};

  // Strip CSS comments to avoid breaking property matching when comments
  // precede or separate declarations (e.g. `a { /* note */ color: #0055ff; }`).
  const cssWithoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");

  for (const match of cssWithoutComments.matchAll(
    /(^|[},])\s*a\s*\{([^}]*)\}/g,
  )) {
    const body = match[2];

    const color = body.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
    if (color) {
      const parsed = parseColor(color[1]);
      if (parsed) rule.color = parsed;
    }

    const decoration = body.match(/(?:^|;)\s*text-decoration\s*:\s*([^;]+)/i);
    if (decoration) {
      rule.underline = decoration[1].trim().toLowerCase().includes("underline");
    }
  }

  return rule;
}

/**
 * `<mjml dir>` as `settings.direction`, kept only when it disagrees with the
 * direction the locale implies. The renderer always writes `dir`, resolved
 * from the locale when a template states no direction, so keeping a value that
 * agrees would add a key the source template never set. `auto`, MJML's
 * default, states no direction.
 */
function readDirection(
  value: string | undefined,
  locale: string,
): ContentDirection | undefined {
  const dir = (value ?? "").trim().toLowerCase();
  if (dir !== "ltr" && dir !== "rtl") return undefined;
  return dir === resolveContentDirection({ locale }) ? undefined : dir;
}

/**
 * The default language: the source's tag, else `defaultLocale`, else the
 * template default (`"en"`). A value that isn't a language tag after `_` →
 * `-` is skipped, with a warning naming it.
 */
function defaultLanguage(
  declared: string | undefined,
  defaultLocale: string | undefined,
  warnings: string[],
): string {
  const rejected: string[] = [];
  let locale: string = REQUIRED_TEMPLATE_DEFAULTS.locale;
  for (const [value, name] of [
    [declared, "the source's default language"],
    [defaultLocale, "defaultLocale"],
  ] as const) {
    if (!value) continue;
    const tag = value.replaceAll("_", "-");
    if (isLocaleTag(tag)) {
      locale = tag;
      break;
    }
    rejected.push(`Ignored ${name} "${value}": unsupported language tag.`);
  }
  for (const message of rejected) warnings.push(`${message} Used "${locale}".`);
  return locale;
}

/** Text settings reproduced by the renderer as document-level typography. */
export function readDocumentTextDefaults(
  $: CheerioAPI,
  cascade: AttributeCascade,
): Pick<TemplateSettings, "textColor" | "fontFamily"> {
  const fontFromCascade =
    canonicalFontStack(cascade.all["font-family"]) ||
    canonicalFontStack(cascade.byTag["mj-text"]?.["font-family"]);
  const fontFromDeclaration =
    findByTag($, "mj-font").first().attr("name") ?? "";
  return {
    textColor:
      parseColor(cascade.byTag["mj-text"]?.color) ||
      parseColor(cascade.all.color) ||
      REQUIRED_TEMPLATE_DEFAULTS.textColor,
    fontFamily:
      fontFromCascade ||
      fontFromDeclaration ||
      REQUIRED_TEMPLATE_DEFAULTS.fontFamily,
  };
}

/**
 * Build `TemplateSettings` from the `mjml` and `mj-body` attributes, the
 * attribute cascade and the remaining `mj-head` children.
 *
 * Optional keys (`preheaderText`, `linkColor`, `direction`) are **omitted**
 * rather than set to `undefined`: an absent key is what the block model means
 * by unset, and a present-but-undefined key serialises into exported JSON.
 */
export function extractSettings(
  $: CheerioAPI,
  cascade: AttributeCascade,
  warnings: string[],
  defaultLocale?: string,
): TemplateContent["settings"] {
  const $body = findByTag($, "mj-body").first();
  const $root = findByTag($, "mjml").first();

  const width =
    parsePxValue($body.attr("width")) || REQUIRED_TEMPLATE_DEFAULTS.width;
  const backgroundColor =
    parseColor($body.attr("background-color")) ||
    REQUIRED_TEMPLATE_DEFAULTS.backgroundColor;

  const { textColor, fontFamily } = readDocumentTextDefaults($, cascade);

  const previewText = findByTag($, "mj-preview").first().text().trim();

  // Every <mj-style> block is pooled before the anchor rule is read, so a bare
  // `a { … }` rule in any of them contributes. Against the renderer's own
  // output that is unambiguous: every other rule it emits is scoped under a
  // class (`.tpl-rich-text-8 p`, `.tpl-button-full a`), so the one bare
  // `a { … }` rule present is the document-level rule this function reads back.
  const anchor = readHeadAnchor($);

  const locale = defaultLanguage(
    $root.attr("lang")?.trim(),
    defaultLocale,
    warnings,
  );
  const direction = readDirection($root.attr("dir"), locale);

  const title = findByTag($, "mj-title").first().text().trim();
  if (title) {
    warnings.push(
      `Dropped <mj-title> ("${title}") — Templatical templates have no document-title field.`,
    );
  }

  const $head = findByTag($, "mj-head").first();
  if ($head.length > 0) {
    for (const $child of childElements($head, $)) {
      const tag = tagOf($child[0]);
      if (!CONSUMED_HEAD_TAGS.has(tag)) {
        warnings.push(`Dropped <${tag}> — it has no Templatical equivalent.`);
      }
    }
  }

  return {
    width,
    backgroundColor,
    textColor,
    linkUnderline: anchor.underline ?? REQUIRED_TEMPLATE_DEFAULTS.linkUnderline,
    fontFamily,
    locale,
    ...(direction ? { direction } : {}),
    ...(anchor.color ? { linkColor: anchor.color } : {}),
    ...(previewText ? { preheaderText: previewText } : {}),
  };
}
