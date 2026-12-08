import type { Block, SocialIcon } from "@templatical/types";
import { isBlankRichText } from "@templatical/types";
import { getVideoThumbnail } from "./videoThumbnail";

/**
 * Whether `@templatical/renderer` emits this social icon. A custom icon needs a
 * non-blank string image URL; any other platform always renders. Mirrors the
 * renderer's `hasUsableImage` (`renderers/social.ts`).
 */
export function isEmittedSocialIcon(icon: SocialIcon): boolean {
  if (icon.platform !== "custom") return true;
  const imageUrl = icon.imageUrl as unknown;
  return typeof imageUrl === "string" && imageUrl.trim() !== "";
}

/**
 * Whether the renderer skips this block for its content alone, so the sent
 * email draws nothing for it: no body, no padding, no background. Preview
 * surfaces drop such a block entirely, because a preview shows the email as it
 * will be sent and the block's empty state is edit-only chrome.
 *
 * Each case mirrors a content check in `packages/renderer/src/renderers/*.ts`.
 * Visibility (`isHiddenOnAll`) is left to the viewport rules, and a custom
 * block is never empty here: its HTML is only known at render time.
 */
export function isEmptyInEmail(block: Block): boolean {
  switch (block.type) {
    case "image":
      // `!`: stored JSON can hold null. A merge-tag src still renders.
      return !block.src;
    case "video":
      // No thumbnail means no `<mj-image>`, merge-tag URL or not.
      return !getVideoThumbnail(block.url ?? "", block.thumbnailUrl);
    case "html":
      return (block.content ?? "") === "";
    case "paragraph":
      return isBlankRichText(block.content ?? "");
    case "menu":
      return block.items.length === 0;
    case "table":
      return block.rows.length === 0;
    case "social":
      return !block.icons.some(isEmittedSocialIcon);
    default:
      return false;
  }
}
