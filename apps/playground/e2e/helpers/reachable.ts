import { expect, type Locator } from "@playwright/test";

/**
 * Asserts that a pointer reaches `control`: nothing covers its centre. A trial
 * click waits for an `aria-disabled` button to become enabled, which the Undo
 * and Redo buttons of an untouched template never do, so those are hit-tested.
 */
export async function expectReachable(control: Locator): Promise<void> {
  if ((await control.getAttribute("aria-disabled")) !== "true") {
    await control.click({ trial: true });
    return;
  }
  await expect
    .poll(() =>
      control.evaluate((element) => {
        const { left, top, width, height } = element.getBoundingClientRect();
        const root = element.getRootNode() as Document | ShadowRoot;
        const hit = root.elementFromPoint(left + width / 2, top + height / 2);
        return hit !== null && element.contains(hit);
      }),
    )
    .toBe(true);
}
