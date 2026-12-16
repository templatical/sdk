import type { Block } from "@templatical/types";
import { escapeAttr } from "./escape";
import { mobileClass } from "./mobile";

/**
 * Check if a block is hidden on all viewports.
 */
export function isHiddenOnAll(block: Block): boolean {
  const visibility = block.visibility;

  if (!visibility) {
    return false;
  }

  return !visibility.desktop && !visibility.mobile;
}

/**
 * Get the MJML css-class attribute string for a block.
 * Returns a string like ` css-class="tpl-hide-desktop"` or empty string.
 *
 * `extraClasses` are appended to the visibility classes on the *same*
 * attribute. MJML keeps only one `css-class` per element, so a caller needing
 * both must merge here rather than emitting a second attribute.
 */
export function getCssClassAttr(
  block: Block,
  extraClasses: string[] = [],
): string {
  const classes = [getCssClasses(block), ...extraClasses]
    .filter((entry) => entry !== "")
    .join(" ");

  if (classes === "") {
    return "";
  }

  return ` css-class="${escapeAttr(classes)}"`;
}

/**
 * Get the block's own CSS classes: visibility hiding and the class carrying
 * its `mobile` overrides.
 */
export function getCssClasses(block: Block): string {
  const visibility = block.visibility;
  const mobile = mobileClass(block);

  if (!visibility) {
    return mobile;
  }

  const classes: string[] = [];

  if (!visibility.desktop) {
    classes.push("tpl-hide-desktop");
  }

  if (!visibility.mobile) {
    classes.push("tpl-hide-mobile");
  }

  if (mobile !== "") {
    classes.push(mobile);
  }

  return classes.join(" ");
}
