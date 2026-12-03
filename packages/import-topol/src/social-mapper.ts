import { createSocialIconsBlock, generateId } from "@templatical/types";
import type {
  SocialIcon,
  SocialIconTone,
  SocialIconSize,
  SocialIconStyle,
  BuiltInSocialPlatform,
} from "@templatical/types";
import { attr, parseAlignment, parsePxValue } from "./attribute-parser";
import { baseStyles, type Converted, type MapContext } from "./block-mapper";
import type { TopolNode } from "./types";

/**
 * Exhaustive over `BuiltInSocialPlatform` on purpose: adding a member to that union
 * without adding it here is a compile error, so this cannot silently fall back
 * to "website" for a platform the block model gained.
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

const ALIASES: Record<string, BuiltInSocialPlatform> = {
  x: "twitter",
  "x-twitter": "twitter",
};

const ICON_SIZES: Array<[number, SocialIconSize]> = [
  [24, "small"],
  [32, "medium"],
  [48, "large"],
];

const KNOWN_STYLES = new Set<string>([
  "solid",
  "outlined",
  "rounded",
  "square",
  "circle",
]);

// Topol ships icon sets whose folder name is not a Templatical style name.
// `outlinedbw` is the outlined set in black and white, so it imports as
// outlined in the dark tone; mapping it to the `solid` fallback would import
// an outlined icon set as filled. Measured: both `/social-icos/outlined/` and
// `/social-icos/outlinedbw/` appear across the reference exports.
const STYLE_ALIASES: Record<
  string,
  { style: SocialIconStyle; tone: SocialIconTone }
> = {
  outlinedbw: { style: "outlined", tone: "dark" },
};

function normalizePlatform(raw: string): BuiltInSocialPlatform | null {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;
  if (Object.hasOwn(ALIASES, cleaned)) return ALIASES[cleaned];
  return Object.hasOwn(KNOWN_PLATFORMS, cleaned)
    ? (cleaned as BuiltInSocialPlatform)
    : null;
}

function nearestSize(px: number): { size: SocialIconSize; exact: boolean } {
  let best = ICON_SIZES[1];
  let gap = Infinity;
  for (const candidate of ICON_SIZES) {
    const d = Math.abs(candidate[0] - px);
    if (d < gap) {
      gap = d;
      best = candidate;
    }
  }
  return { size: best[1], exact: gap === 0 };
}

/** The style (and tone) the segment of `https://…/social-icos/<style>/` names. */
function styleFromBaseUrl(
  baseUrl: string | undefined,
): { style: SocialIconStyle; tone?: SocialIconTone } | undefined {
  if (!baseUrl) return undefined;
  const segment = baseUrl.split("?")[0].split("/").filter(Boolean).at(-1) ?? "";
  if (KNOWN_STYLES.has(segment)) return { style: segment as SocialIconStyle };
  return Object.hasOwn(STYLE_ALIASES, segment)
    ? STYLE_ALIASES[segment]
    : undefined;
}

/**
 * Convert Topol's MJML v3 social block.
 *
 * `display` decides which icons render and in what order; a platform with
 * `*-href` set but absent from `display` was not shown in the email and is
 * not imported.
 */
export function convertSocial(
  node: TopolNode,
  _ctx: MapContext,
): Converted | null {
  const display = attr(node, "display");
  if (!display) return null;

  const notes: string[] = [];
  const icons: SocialIcon[] = [];
  const seen = new Set<string>();
  const repeated = new Map<string, number>();

  for (const token of display.trim().split(/\s+/)) {
    const rawName = token.split(":")[0];
    if (!rawName) continue;

    const url = attr(node, `${rawName}-href`);
    if (!url) continue;

    const platform = normalizePlatform(rawName);
    const key = JSON.stringify([platform ?? "website", url]);
    if (seen.has(key)) {
      const name = platform ?? "website";
      repeated.set(name, (repeated.get(name) ?? 0) + 1);
      continue;
    }
    seen.add(key);
    if (!platform) {
      notes.push(
        `Unrecognised social platform "${rawName}" mapped to "website".`,
      );
    }

    icons.push({ id: generateId(), platform: platform ?? "website", url });
  }
  for (const [platform, count] of repeated) {
    notes.push(
      `Dropped ${count} repeated "${platform}" ${count === 1 ? "icon" : "icons"}.`,
    );
  }

  if (icons.length === 0) return null;

  const fromBaseUrl = styleFromBaseUrl(attr(node, "base-url"));

  const declaredSize = attr(node, "icon-size");
  let iconSize: SocialIconSize | undefined;
  if (declaredSize !== undefined) {
    const px = parsePxValue(declaredSize);
    const resolved = nearestSize(px);
    iconSize = resolved.size;
    if (!resolved.exact) {
      notes.push(
        `Icon size ${declaredSize} is not one of 24/32/48px; resolved to "${resolved.size}".`,
      );
    }
  }

  return {
    block: createSocialIconsBlock({
      icons,
      align: parseAlignment(attr(node, "align"), "center"),
      ...(iconSize ? { iconSize } : {}),
      ...(fromBaseUrl ? { iconStyle: fromBaseUrl.style } : {}),
      ...(fromBaseUrl?.tone ? { iconTone: fromBaseUrl.tone } : {}),
      ...baseStyles(node, _ctx),
    }),
    entry: {
      sourceTag: "mj-social",
      templaticalBlockType: "social",
      status: notes.length > 0 ? "approximated" : "converted",
      ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
    },
  };
}
