import { getVideoThumbnail, type VideoBlock } from "@templatical/types";
import type { RenderContext } from "../render-context";
import { escapeAttr } from "../escape";
import { toPaddingString } from "../padding";
import { bgAttr, fluidOnMobileAttr, heightAttr } from "../utils";
import { isHiddenOnAll, getCssClassAttr } from "../visibility";

/**
 * Render a video block to MJML markup.
 * Videos in email are rendered as a linked thumbnail image pointing to the video URL.
 */
export function renderVideo(block: VideoBlock, context: RenderContext): string {
  if (isHiddenOnAll(block)) {
    return "";
  }

  const thumbnailUrl = getVideoThumbnail(block.url, block.thumbnailUrl);

  if (!thumbnailUrl) {
    return "";
  }

  const padding = toPaddingString(block.styles.padding);
  const bgColor = bgAttr(block.styles.backgroundColor, "container");
  const width = escapeAttr(
    block.width === "full" ? context.containerWidth + "px" : block.width + "px",
  );
  const height = heightAttr(block.height);
  const fluid = fluidOnMobileAttr(block, context);
  const visibilityAttr = getCssClassAttr(block);

  const src = escapeAttr(thumbnailUrl);
  const alt = escapeAttr(block.alt);
  const align = escapeAttr(block.align);
  const href = escapeAttr(block.url);

  return `<mj-image
  src="${src}"
  alt="${alt}"
  width="${width}"${height}${fluid}
  align="${align}"
  padding="${padding}"
  href="${href}"
  target="_blank"
  rel="noopener"${bgColor}${visibilityAttr}
/>`;
}
