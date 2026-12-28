import {
  SOCIAL_ICON_GLYPHS,
  type SocialIconGlyph,
} from "@templatical/types/internal";
import { type BuiltInSocialPlatform } from "@templatical/types";

/**
 * Icon glyph (SVG path + brand color) per platform. Re-exported from
 * `@templatical/types/internal` so the editor's inline SVG and the renderer's
 * PNG rasterizer never drift. Platform display labels are NOT here — they
 * come from i18n (`t.social.platforms[platform]`).
 */
export const socialIcons: Record<BuiltInSocialPlatform, SocialIconGlyph> =
  SOCIAL_ICON_GLYPHS;

export const socialIconSizeMap: Record<"small" | "medium" | "large", number> = {
  small: 24,
  medium: 32,
  large: 48,
};

export const socialPlatformOptions: BuiltInSocialPlatform[] = [
  "facebook",
  "twitter",
  "instagram",
  "linkedin",
  "xing",
  "youtube",
  "tiktok",
  "pinterest",
  "email",
  "website",
  "whatsapp",
  "telegram",
  "discord",
  "snapchat",
  "reddit",
  "github",
  "dribbble",
  "behance",
];
