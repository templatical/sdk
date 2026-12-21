import type { Cheerio } from "cheerio";
import {
  canonicalFontStack,
  createMenuBlock,
  createSocialIconsBlock,
  createTableBlock,
  generateId,
} from "@templatical/types";
import {
  toTableCellHtml,
  parseHtmlSpan,
  SOCIAL_ICON_TONES,
  SOCIAL_ICON_STYLES,
} from "@templatical/types/internal";
import type {
  MenuItemData,
  SocialIcon,
  SocialIconTone,
  SocialIconSize,
  SocialIconStyle,
  BuiltInSocialPlatform,
  TableRowData,
} from "@templatical/types";
import type { Element } from "domhandler";
import { parseAlignment, parseColor, parsePxValue } from "./attribute-parser";
import {
  childElements,
  isRenderedCustomSocialIcon,
  ownAttr,
  resolveAttributes,
  tagOf,
  type Attrs,
} from "./attribute-resolver";
import {
  baseFields,
  navbarHref,
  spansRows,
  tableCellNotes,
  type ConvertContext,
  type Converted,
} from "./block-base";

/**
 * Exhaustive over `BuiltInSocialPlatform` on purpose: adding a member to that union
 * without adding it here is a compile error, so the importer cannot silently
 * fall back to "website" for a platform the block model gained.
 */
const KNOWN_PLATFORMS: Record<BuiltInSocialPlatform, true> = {
  facebook: true,
  twitter: true,
  instagram: true,
  linkedin: true,
  xing: true,
  youtube: true,
  tiktok: true,
  pinterest: true,
  email: true,
  whatsapp: true,
  telegram: true,
  discord: true,
  snapchat: true,
  reddit: true,
  github: true,
  dribbble: true,
  behance: true,
  website: true,
};

const PLATFORM_ALIASES: Record<string, BuiltInSocialPlatform> = {
  x: "twitter",
  "x-twitter": "twitter",
};

/**
 * Icon packs (and MJML's `-noshare` variants) append tokens to the platform
 * slug: `facebook-round-outlined.png`, `facebook-noshare`. Those stems are not
 * `BuiltInSocialPlatform` values, so a lookup that stops at the raw filename maps
 * the icon to `"website"` and the platform name is lost.
 */
const PLATFORM_PACK_TOKENS = new Set([
  "noshare",
  "round",
  "outlined",
  "square",
  "circle",
  "solid",
]);

function lookupPlatform(cleaned: string): BuiltInSocialPlatform | null {
  if (PLATFORM_ALIASES[cleaned]) return PLATFORM_ALIASES[cleaned];
  return cleaned in KNOWN_PLATFORMS ? (cleaned as BuiltInSocialPlatform) : null;
}

function normalizePlatform(raw: string): BuiltInSocialPlatform | null {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;

  const direct = lookupPlatform(cleaned);
  if (direct) return direct;

  const parts = cleaned.split("-");
  while (
    parts.length > 1 &&
    PLATFORM_PACK_TOKENS.has(parts[parts.length - 1])
  ) {
    parts.pop();
    const candidate = parts.join("-");
    const hit = lookupPlatform(candidate);
    if (hit) return hit;
  }
  return null;
}

/** The `<dir>/<platform>.png` tail of the URL `renderers/social.ts:79` builds. */
function platformFromSrc(src: string): { platform: string; style: string } {
  const parts = src.split("?")[0].split("/").filter(Boolean);
  const file = parts.at(-1) ?? "";
  return {
    platform: file.replace(/\.[a-z0-9]+$/i, ""),
    style: parts.at(-2) ?? "",
  };
}

const ICON_SIZES: Array<[number, SocialIconSize]> = [
  [24, "small"],
  [32, "medium"],
  [48, "large"],
];

function nearestIconSize(px: number): { size: SocialIconSize; exact: boolean } {
  let best = ICON_SIZES[1];
  let bestGap = Infinity;
  for (const candidate of ICON_SIZES) {
    const gap = Math.abs(candidate[0] - px);
    if (gap < bestGap) {
      bestGap = gap;
      best = candidate;
    }
  }
  return { size: best[1], exact: bestGap === 0 };
}

const RADIUS_STYLES: Record<string, SocialIconStyle> = {
  "50%": "circle",
  "8px": "rounded",
  "0": "square",
  "4px": "solid",
};

/**
 * The style and tone in an icon folder the renderer names: `circle` for a
 * brand-colored circle, `circle-dark` for a dark one (`socialIconAssetDir`).
 */
function iconDirParts(
  dir: string,
): { style: SocialIconStyle; tone?: SocialIconTone } | null {
  const [style, tone, ...rest] = dir.split("-");
  if (rest.length > 0 || !SOCIAL_ICON_STYLES.includes(style as SocialIconStyle))
    return null;
  if (tone === undefined) return { style: style as SocialIconStyle };
  return SOCIAL_ICON_TONES.includes(tone as SocialIconTone) && tone !== "brand"
    ? { style: style as SocialIconStyle, tone: tone as SocialIconTone }
    : null;
}

export function convertSocial(
  $el: Cheerio<Element>,
  attrs: Attrs,
  ctx: ConvertContext,
): Converted | null {
  const elements = childElements($el, ctx.$).filter(
    ($child) => tagOf($child[0]) === "mj-social-element",
  );
  if (elements.length === 0) return null;

  const notes: string[] = [];
  const icons: SocialIcon[] = [];

  let iconStyle: SocialIconStyle | null = null;
  let iconTone: SocialIconTone | undefined;
  let iconSizePx = 0;
  let spacing = 0;

  elements.forEach(($child, index) => {
    const childAttrs = resolveAttributes($child, ctx.cascade);
    const src = (childAttrs.src ?? "").trim();
    const fromSrc = src ? platformFromSrc(src) : { platform: "", style: "" };

    const name = (childAttrs.name ?? "").trim();
    const alt = (childAttrs.alt ?? "").trim();
    const href = (childAttrs.href ?? "").trim();
    // A rendered custom icon is marked, so its `src` stays its own artwork
    // even when the file is named after a network. Otherwise `alt` names a
    // platform only without a `src`: with one, an unrecognised file is the
    // icon's own artwork, and it stays a custom icon below.
    const platform = isRenderedCustomSocialIcon(childAttrs)
      ? undefined
      : (normalizePlatform(name) ??
        normalizePlatform(fromSrc.platform) ??
        (src ? undefined : normalizePlatform(alt)));
    // An unrecognised icon with its own image stays a custom icon. Nothing
    // is lost, so it adds no note. Without an image it stays `website`.
    if (!platform && src) {
      icons.push({
        id: generateId(),
        platform: "custom",
        imageUrl: src,
        url: href,
        ...(alt ? { alt } : {}),
      });
    } else {
      if (!platform) {
        // An unrecognised icon here has no `src`: its name or alt names it.
        const rawName = name || alt;
        if (rawName) {
          notes.push(
            `Unrecognised social platform "${rawName}" mapped to "website".`,
          );
        }
      }
      icons.push({
        id: generateId(),
        platform: platform ?? "website",
        url: href,
      });
    }

    const fromDir = iconStyle ? null : iconDirParts(fromSrc.style);
    if (fromDir) {
      iconStyle = fromDir.style;
      iconTone = fromDir.tone;
    }

    if (iconSizePx === 0) {
      iconSizePx = parsePxValue(childAttrs["icon-size"]);
    }

    // The final element emits `0` right-padding, so spacing is only readable
    // from a non-final one (renderers/social.ts:82).
    if (spacing === 0 && index < elements.length - 1) {
      spacing = parsePxValue((childAttrs.padding ?? "").trim().split(/\s+/)[1]);
    }

    if (!iconStyle) {
      const radius = (childAttrs["border-radius"] ?? "").trim().toLowerCase();
      const mapped = RADIUS_STYLES[radius];
      if (mapped) {
        iconStyle = mapped;
        if (radius === "4px") {
          notes.push(
            'Icon border-radius 4px maps to both "solid" and "outlined"; resolved to "solid".',
          );
        }
      }
    }
  });

  const declaredSize = parsePxValue(attrs["icon-size"]) || iconSizePx;
  let iconSize: SocialIconSize | undefined;
  if (declaredSize > 0) {
    const resolved = nearestIconSize(declaredSize);
    iconSize = resolved.size;
    if (!resolved.exact) {
      notes.push(
        `Icon size ${declaredSize}px is not one of 24/32/48; resolved to "${resolved.size}".`,
      );
    }
  }

  const block = createSocialIconsBlock({
    icons,
    align: parseAlignment(attrs.align, "center"),
    ...(iconSize ? { iconSize } : {}),
    ...(iconStyle ? { iconStyle } : {}),
    ...(iconTone ? { iconTone } : {}),
    ...(spacing > 0 ? { spacing } : {}),
    ...baseFields(attrs),
  });

  return {
    block,
    entry: {
      sourceTag: "mj-social",
      templaticalBlockType: "social",
      status: notes.length > 0 ? "approximated" : "converted",
      ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
    },
  };
}

export function convertNavbar(
  $el: Cheerio<Element>,
  attrs: Attrs,
  ctx: ConvertContext,
): Converted | null {
  const links = childElements($el, ctx.$).filter(
    ($child) => tagOf($child[0]) === "mj-navbar-link",
  );
  if (links.length === 0) return null;

  const items: MenuItemData[] = links.map(($link) => {
    const linkAttrs = resolveAttributes($link, ctx.cascade);
    // ownAttr, not linkAttrs directly — same cascade-vs-own distinction as
    // the block-level font-family read below: a hand-written document's own
    // <mj-attributes><mj-navbar-link color="…"/></mj-attributes> default must
    // not be read back as this link's own override.
    const color = parseColor(
      ownAttr(linkAttrs, "color", "mj-navbar-link", ctx.cascade),
    );
    return {
      id: generateId(),
      text: ($link.text() ?? "").trim(),
      url: (navbarHref(linkAttrs.href, attrs["base-url"]) ?? "").trim(),
      openInNewTab: (linkAttrs.target ?? "").toLowerCase() === "_blank",
      bold: (linkAttrs["font-weight"] ?? "").toLowerCase() === "bold",
      underline: (linkAttrs["text-decoration"] ?? "").includes("underline"),
      ...(color ? { color } : {}),
    };
  });

  const fontSize = parsePxValue(attrs["font-size"]);
  // ownAttr, not attrs directly — same cascade-vs-own distinction ownAttr
  // documents (attribute-resolver.ts): our own renderer never emits
  // mj-navbar, but a hand-written document's own
  // <mj-attributes><mj-navbar font-family="…"/></mj-attributes> default must
  // not be read back as this navbar's own override.
  const fontFamily = canonicalFontStack(
    ownAttr(attrs, "font-family", "mj-navbar", ctx.cascade),
  );

  const block = createMenuBlock({
    items,
    textAlign: parseAlignment(attrs.align, "center"),
    ...(fontSize > 0 ? { fontSize } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...baseFields(attrs),
  });

  return {
    block,
    entry: {
      sourceTag: "mj-navbar",
      templaticalBlockType: "menu",
      status: "converted",
    },
  };
}

export function convertNativeTable(
  $el: Cheerio<Element>,
  attrs: Attrs,
  ctx: ConvertContext,
): Converted | null {
  const $ = ctx.$;
  // .find("tr") is a descendant search, so a <table> nested inside a cell
  // would otherwise contribute its own rows here too, interleaved with
  // $el's own. Keep only rows with no "table" ancestor between themselves
  // and $el — a nested table's rows stay untouched inside their cell's
  // content, read verbatim by the .html() call below.
  const rowEls = $el
    .find("tr")
    .toArray()
    .filter((tr) => $(tr).parentsUntil($el, "table").length === 0);
  if (rowEls.length === 0) return null;

  // A cell holds inline HTML; markup it can't hold is flattened. A column
  // span is kept; a row span is dropped.
  let flattened = false;
  let rowSpanDropped = false;
  const rows: TableRowData[] = rowEls.map((rowEl) => ({
    id: generateId(),
    cells: $(rowEl)
      .children()
      .toArray()
      .map((cellEl) => {
        const cell = toTableCellHtml($(cellEl).html() ?? "");
        if (cell.flattened) flattened = true;
        if (spansRows($(cellEl).attr("rowspan"))) {
          rowSpanDropped = true;
        }
        const colSpan = parseHtmlSpan($(cellEl).attr("colspan"));
        return {
          id: generateId(),
          content: cell.html,
          ...(colSpan > 1 ? { colSpan } : {}),
        };
      }),
  }));

  const hasHeaderRow = $(rowEls[0])
    .children()
    .toArray()
    .some((cell) => tagOf(cell) === "th");

  // ownAttr, not attrs directly — same cascade-vs-own distinction as
  // convertNavbar above: a hand-written document's own
  // <mj-attributes><mj-table color="…" font-family="…"/></mj-attributes>
  // default must not be read back as this table's own override.
  const color = parseColor(ownAttr(attrs, "color", "mj-table", ctx.cascade));
  const fontSize = parsePxValue(attrs["font-size"]);
  const fontFamily = canonicalFontStack(
    ownAttr(attrs, "font-family", "mj-table", ctx.cascade),
  );

  const notes = tableCellNotes(flattened, rowSpanDropped);
  const block = createTableBlock({
    rows,
    hasHeaderRow,
    textAlign: parseAlignment(attrs.align, "left"),
    ...(color ? { color } : {}),
    ...(fontSize > 0 ? { fontSize } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...baseFields(attrs),
  });

  return {
    block,
    entry: {
      sourceTag: "mj-table",
      templaticalBlockType: "table",
      ...(notes.length > 0
        ? { status: "approximated" as const, note: notes.join(" ") }
        : { status: "converted" as const }),
    },
  };
}
